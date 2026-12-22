use crate::remote_access::{PairPoll, RemoteAccessManager};
use http_body_util::{BodyExt, Full};
use hyper::body::{Bytes, Incoming};
use hyper::header::{
    HeaderName, ACCESS_CONTROL_ALLOW_HEADERS, ACCESS_CONTROL_ALLOW_METHODS,
    ACCESS_CONTROL_ALLOW_ORIGIN, ACCESS_CONTROL_MAX_AGE, CONTENT_LENGTH, CONTENT_TYPE, HOST,
    ORIGIN, VARY,
};
use hyper::server::conn::http1;
use hyper::service::service_fn;
use hyper::{Method, Request, Response, StatusCode};
use hyper_util::rt::{TokioIo, TokioTimer};
use serde_json::{json, Value};
use std::collections::{HashMap, VecDeque};
use std::convert::Infallible;
use std::net::{SocketAddr, TcpListener as StdTcpListener};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::net::TcpListener;
use tokio::sync::Semaphore;

pub const LOOPBACK_BRIDGE_PORT: u16 = 39741;
const ALLOWED_ORIGIN: &str = "https://anhvanphongmaster.github.io";
const MAX_BODY: usize = 2048;
const MAX_PER_MINUTE: usize = 120;
const MAX_PER_IDENTITY_PER_MINUTE: usize = 60;
const MAX_RATE_BUCKETS: usize = 256;
const MAX_CONNECTIONS: usize = 32;
const REQUEST_TIMEOUT: Duration = Duration::from_secs(10);
const EXPECTED_HOST_ENV: &str = "AVP_TAILSCALE_SERVE_HOST";

struct CachedPair {
    request_id: String,
    client_name: String,
    expires: Instant,
}
#[derive(Default)]
struct RateLimiter {
    buckets: Mutex<HashMap<String, VecDeque<Instant>>>,
}
impl RateLimiter {
    fn allow(&self, key: &str, limit: usize) -> bool {
        let now = Instant::now();
        let Ok(mut buckets) = self.buckets.lock() else {
            return false;
        };
        buckets.retain(|_, bucket| {
            while bucket
                .front()
                .is_some_and(|t| now.duration_since(*t) >= Duration::from_secs(60))
            {
                bucket.pop_front();
            }
            !bucket.is_empty()
        });
        if !buckets.contains_key(key) && buckets.len() >= MAX_RATE_BUCKETS {
            return false;
        }
        let bucket = buckets.entry(key.to_string()).or_default();
        if bucket.len() >= limit {
            return false;
        }
        bucket.push_back(now);
        true
    }
}
struct State {
    pairing: RemoteAccessManager,
    limiter: RateLimiter,
    expected_host: Option<String>,
    cache: Mutex<HashMap<String, CachedPair>>,
    sequence: AtomicU64,
}
impl State {
    fn new(pairing: RemoteAccessManager) -> Self {
        let expected_host = std::env::var(EXPECTED_HOST_ENV)
            .ok()
            .and_then(|value| normalize_expected_host(&value));
        Self::with_expected_host(pairing, expected_host)
    }
    fn with_expected_host(pairing: RemoteAccessManager, expected_host: Option<String>) -> Self {
        Self {
            pairing,
            limiter: RateLimiter::default(),
            expected_host,
            cache: Mutex::new(HashMap::new()),
            sequence: AtomicU64::new(1),
        }
    }
    fn request_id(&self) -> String {
        format!("bridge-{}", self.sequence.fetch_add(1, Ordering::Relaxed))
    }
}
type Reply = Response<Full<Bytes>>;

fn reply(status: StatusCode, body: Value, origin: &str, id: &str) -> Reply {
    Response::builder()
        .status(status)
        .header(CONTENT_TYPE, "application/json; charset=utf-8")
        .header("Cache-Control", "no-store")
        .header("X-Content-Type-Options", "nosniff")
        .header(ACCESS_CONTROL_ALLOW_ORIGIN, origin)
        .header(VARY, "Origin")
        .header("X-AVP-Request-Id", id)
        .body(Full::new(Bytes::from(
            serde_json::to_vec(&body).unwrap_or_else(|_| b"{}".to_vec()),
        )))
        .expect("static bridge response headers are valid")
}
fn error(
    status: StatusCode,
    code: &str,
    message: &str,
    origin: &str,
    id: &str,
    retryable: bool,
) -> Reply {
    reply(
        status,
        json!({"error":{"code":code,"message":message,"retryable":retryable,"requestId":id}}),
        origin,
        id,
    )
}
fn header<'a>(req: &'a Request<Incoming>, name: HeaderName) -> Option<&'a str> {
    let all = req.headers().get_all(name);
    if all.iter().count() != 1 {
        return None;
    }
    all.iter().next()?.to_str().ok()
}
fn valid_host(host: &str) -> bool {
    if host.len() > 253
        || host.contains(':')
        || host.ends_with('.')
        || !host.is_ascii()
        || !host.ends_with(".ts.net")
    {
        return false;
    }
    let labels: Vec<_> = host.split('.').collect();
    labels.len() >= 4
        && labels.iter().all(|label| {
            !label.is_empty()
                && label.len() <= 63
                && !label.starts_with('-')
                && !label.ends_with('-')
                && label
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b == b'-')
        })
}
fn normalize_expected_host(value: &str) -> Option<String> {
    let host = value.trim().to_ascii_lowercase();
    valid_host(&host).then_some(host)
}
fn host_matches_pin(received: &str, expected: Option<&str>) -> bool {
    expected.is_some_and(|pinned| valid_host(received) && received.eq_ignore_ascii_case(pinned))
}
fn valid_login(login: &str) -> bool {
    !login.is_empty()
        && login.len() <= 254
        && login.is_ascii()
        && !login
            .bytes()
            .any(|b| b.is_ascii_control() || b.is_ascii_whitespace())
}
fn valid_cors_headers(value: &str) -> bool {
    value.split(',').all(|header| {
        let header = header.trim().to_ascii_lowercase();
        header.is_empty()
            || matches!(
                header.as_str(),
                "authorization" | "content-type" | "idempotency-key"
            )
    })
}
async fn bounded_body(mut body: Incoming) -> Result<Vec<u8>, ()> {
    let mut out = Vec::new();
    while let Some(frame) = body.frame().await {
        let data = frame.map_err(|_| ())?.into_data().map_err(|_| ())?;
        if out.len().saturating_add(data.len()) > MAX_BODY {
            return Err(());
        }
        out.extend_from_slice(&data);
    }
    Ok(out)
}
async fn handle(req: Request<Incoming>, state: Arc<State>, peer: SocketAddr) -> Reply {
    let id = state.request_id();
    let origin = match header(&req, ORIGIN) {
        Some(v) if v == ALLOWED_ORIGIN => v.to_string(),
        _ => {
            return error(
                StatusCode::FORBIDDEN,
                "ORIGIN_NOT_ALLOWED",
                "Origin không được phép.",
                "",
                &id,
                false,
            )
        }
    };
    let received_host = header(&req, HOST).unwrap_or("");
    if !host_matches_pin(received_host, state.expected_host.as_deref()) {
        let (status, code, message) = if state.expected_host.is_some() {
            (
                StatusCode::BAD_REQUEST,
                "HOST_NOT_ALLOWED",
                "Host không khớp chính xác Tailscale Serve hostname đã ghim.",
            )
        } else {
            (
                StatusCode::SERVICE_UNAVAILABLE,
                "HOST_PIN_NOT_CONFIGURED",
                "Desktop chưa cấu hình AVP_TAILSCALE_SERVE_HOST.",
            )
        };
        return error(status, code, message, &origin, &id, false);
    }
    let tailscale_login = match header(&req, HeaderName::from_static("tailscale-user-login")) {
        Some(value) if valid_login(value) => value.to_string(),
        _ => {
            return error(
                StatusCode::FORBIDDEN,
                "TAILSCALE_IDENTITY_REQUIRED",
                "Yêu cầu phải đi qua Tailscale Serve đã xác thực.",
                &origin,
                &id,
                false,
            )
        }
    };
    let peer_key = format!("peer:{}", peer.ip());
    let identity_key = format!("identity:{}", tailscale_login.to_ascii_lowercase());
    if !state.limiter.allow(&peer_key, MAX_PER_MINUTE)
        || !state
            .limiter
            .allow(&identity_key, MAX_PER_IDENTITY_PER_MINUTE)
    {
        return error(
            StatusCode::TOO_MANY_REQUESTS,
            "RATE_LIMITED",
            "Danh tính Tailscale đã vượt giới hạn yêu cầu; hãy thử lại sau.",
            &origin,
            &id,
            true,
        );
    }
    if req.method() == Method::OPTIONS {
        let method = req
            .headers()
            .get("access-control-request-method")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        let headers = req
            .headers()
            .get("access-control-request-headers")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        if !matches!(method, "GET" | "POST" | "DELETE") || !valid_cors_headers(headers) {
            return error(
                StatusCode::FORBIDDEN,
                "PREFLIGHT_NOT_ALLOWED",
                "CORS preflight không được phép.",
                &origin,
                &id,
                false,
            );
        }
        return Response::builder()
            .status(StatusCode::NO_CONTENT)
            .header(ACCESS_CONTROL_ALLOW_ORIGIN, origin.as_str())
            .header(ACCESS_CONTROL_ALLOW_METHODS, "GET, POST, DELETE, OPTIONS")
            .header(
                ACCESS_CONTROL_ALLOW_HEADERS,
                "Authorization, Content-Type, Idempotency-Key",
            )
            .header(ACCESS_CONTROL_MAX_AGE, "300")
            .header(VARY, "Origin")
            .header("Cache-Control", "no-store")
            .body(Full::new(Bytes::new()))
            .expect("static preflight headers are valid");
    }
    if req.uri().query().is_some()
        || req.uri().authority().is_some()
        || req.uri().scheme().is_some()
    {
        return error(
            StatusCode::BAD_REQUEST,
            "INVALID_REQUEST_TARGET",
            "Request target không hợp lệ.",
            &origin,
            &id,
            false,
        );
    }
    let path = req.uri().path();
    if req.method() == Method::GET && path == "/api/v1/health" {
        return reply(
            StatusCode::OK,
            json!({"status":"online","desktop":{"name":"AVP AI OFFICE Desktop"},"bridge":{"protocolVersion":1}}),
            &origin,
            &id,
        );
    }
    if req.method() == Method::GET && path == "/api/v1/heartbeat" {
        let token = header(&req, hyper::header::AUTHORIZATION)
            .and_then(|value| value.strip_prefix("Bearer "))
            .filter(|value| {
                value.len() == 64 && value.bytes().all(|byte| byte.is_ascii_hexdigit())
            });
        let Some(token) = token else {
            return error(
                StatusCode::UNAUTHORIZED,
                "HEARTBEAT_AUTH_REQUIRED",
                "Heartbeat yêu cầu phiên Desktop đã ghép đôi.",
                &origin,
                &id,
                false,
            );
        };
        let paired_client = match state.pairing.validate_session(token) {
            Ok(name) => name,
            Err(_) => {
                return error(
                    StatusCode::UNAUTHORIZED,
                    "HEARTBEAT_SESSION_INVALID",
                    "Phiên Desktop đã hết hạn hoặc bị thu hồi.",
                    &origin,
                    &id,
                    false,
                );
            }
        };
        return reply(
            StatusCode::OK,
            json!({
                "status":"online",
                "desktop":{"name":"AVP AI OFFICE Desktop"},
                "pairedClient":paired_client,
                "heartbeat":{"protocolVersion":1,"authenticated":true}
            }),
            &origin,
            &id,
        );
    }
    if req.method() == Method::POST && path == "/api/v1/pair/exchange" {
        let content_type = req
            .headers()
            .get(CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        if content_type.split(';').next().unwrap_or("").trim() != "application/json" {
            return error(
                StatusCode::UNSUPPORTED_MEDIA_TYPE,
                "CONTENT_TYPE_REQUIRED",
                "Yêu cầu Content-Type application/json.",
                &origin,
                &id,
                false,
            );
        }
        if req
            .headers()
            .get(CONTENT_LENGTH)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.parse::<usize>().ok())
            .is_some_and(|n| n > MAX_BODY)
        {
            return error(
                StatusCode::PAYLOAD_TOO_LARGE,
                "BODY_TOO_LARGE",
                "Nội dung yêu cầu vượt giới hạn.",
                &origin,
                &id,
                false,
            );
        }
        let bytes = match bounded_body(req.into_body()).await {
            Ok(v) => v,
            Err(_) => {
                return error(
                    StatusCode::PAYLOAD_TOO_LARGE,
                    "BODY_TOO_LARGE_OR_INVALID",
                    "Nội dung quá lớn hoặc không hợp lệ.",
                    &origin,
                    &id,
                    false,
                )
            }
        };
        let value: Value = match serde_json::from_slice(&bytes) {
            Ok(v) => v,
            Err(_) => {
                return error(
                    StatusCode::BAD_REQUEST,
                    "INVALID_JSON",
                    "JSON không hợp lệ.",
                    &origin,
                    &id,
                    false,
                )
            }
        };
        let Some(obj) = value.as_object() else {
            return error(
                StatusCode::BAD_REQUEST,
                "INVALID_REQUEST",
                "Body phải là JSON object.",
                &origin,
                &id,
                false,
            );
        };
        let code = obj.get("code").and_then(Value::as_str).unwrap_or("");
        let name = obj.get("clientName").and_then(Value::as_str).unwrap_or("");
        let client_id = obj
            .get("clientRequestId")
            .and_then(Value::as_str)
            .unwrap_or("");
        if obj.len() != 3
            || code.len() != 6
            || !code.bytes().all(|b| b.is_ascii_digit())
            || name.is_empty()
            || name.len() > 48
            || name.chars().any(char::is_control)
            || !(16..=64).contains(&client_id.len())
            || !client_id
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b == b'-')
        {
            return error(
                StatusCode::BAD_REQUEST,
                "INVALID_REQUEST",
                "Thông tin ghép đôi không hợp lệ.",
                &origin,
                &id,
                false,
            );
        }
        let mut client_label = format!("{} · {}", tailscale_login, name);
        while client_label.len() > 64 {
            client_label.pop();
        }
        let cached = {
            let now = Instant::now();
            let Ok(mut cache) = state.cache.lock() else {
                return error(
                    StatusCode::SERVICE_UNAVAILABLE,
                    "PAIRING_UNAVAILABLE",
                    "Dịch vụ ghép đôi tạm thời không khả dụng.",
                    &origin,
                    &id,
                    true,
                );
            };
            cache.retain(|_, v| v.expires > now);
            cache
                .get(client_id)
                .map(|v| (v.request_id.clone(), v.client_name.clone()))
        };
        if let Some((request_id, cached_name)) = cached {
            if cached_name != client_label {
                return error(
                    StatusCode::CONFLICT,
                    "IDEMPOTENCY_CONFLICT",
                    "clientRequestId đã dùng cho yêu cầu khác.",
                    &origin,
                    &id,
                    false,
                );
            }
            return reply(
                StatusCode::ACCEPTED,
                json!({"status":"pending","requestId":request_id}),
                &origin,
                &id,
            );
        }
        match state.pairing.request_pair(code, &client_label) {
            Ok(pair_id) => {
                if let Ok(mut cache) = state.cache.lock() {
                    cache.insert(
                        client_id.to_string(),
                        CachedPair {
                            request_id: pair_id.clone(),
                            client_name: client_label.clone(),
                            expires: Instant::now() + Duration::from_secs(120),
                        },
                    );
                }
                reply(
                    StatusCode::ACCEPTED,
                    json!({"status":"pending","requestId":pair_id}),
                    &origin,
                    &id,
                )
            }
            Err(_) => error(
                StatusCode::BAD_REQUEST,
                "PAIRING_CODE_REJECTED",
                "Mã ghép đôi không hợp lệ, hết hạn hoặc đang có yêu cầu chờ.",
                &origin,
                &id,
                false,
            ),
        }
    } else if req.method() == Method::POST && path == "/api/v1/pair/poll" {
        let content_type = req
            .headers()
            .get(CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        if content_type.split(';').next().unwrap_or("").trim() != "application/json" {
            return error(
                StatusCode::UNSUPPORTED_MEDIA_TYPE,
                "CONTENT_TYPE_REQUIRED",
                "Yêu cầu Content-Type application/json.",
                &origin,
                &id,
                false,
            );
        }
        let bytes = match bounded_body(req.into_body()).await {
            Ok(v) => v,
            Err(_) => {
                return error(
                    StatusCode::PAYLOAD_TOO_LARGE,
                    "BODY_TOO_LARGE_OR_INVALID",
                    "Nội dung quá lớn hoặc không hợp lệ.",
                    &origin,
                    &id,
                    false,
                )
            }
        };
        let value: Value = match serde_json::from_slice(&bytes) {
            Ok(v) => v,
            Err(_) => {
                return error(
                    StatusCode::BAD_REQUEST,
                    "INVALID_JSON",
                    "JSON không hợp lệ.",
                    &origin,
                    &id,
                    false,
                )
            }
        };
        let Some(obj) = value.as_object() else {
            return error(
                StatusCode::BAD_REQUEST,
                "INVALID_REQUEST",
                "Body phải là JSON object.",
                &origin,
                &id,
                false,
            );
        };
        let pair_id = obj.get("requestId").and_then(Value::as_str).unwrap_or("");
        if obj.len() != 1
            || !pair_id.starts_with("pair-")
            || pair_id.len() != 37
            || !pair_id[5..].bytes().all(|b| b.is_ascii_hexdigit())
        {
            return error(
                StatusCode::BAD_REQUEST,
                "INVALID_PAIR_REQUEST",
                "Mã yêu cầu ghép đôi không hợp lệ.",
                &origin,
                &id,
                false,
            );
        }
        match state.pairing.poll_pair(pair_id) {
            Ok(PairPoll::Pending) => reply(
                StatusCode::ACCEPTED,
                json!({"status":"pending"}),
                &origin,
                &id,
            ),
            Ok(PairPoll::Approved {
                session_token,
                expires_in_seconds,
            }) => reply(
                StatusCode::OK,
                json!({"status":"approved","sessionToken":session_token,"expiresInSeconds":expires_in_seconds}),
                &origin,
                &id,
            ),
            Err(_) => error(
                StatusCode::GONE,
                "PAIR_REQUEST_EXPIRED_OR_CONSUMED",
                "Yêu cầu đã hết hạn, bị từ chối hoặc token đã được cấp.",
                &origin,
                &id,
                false,
            ),
        }
    } else if req.method() == Method::POST && path == "/api/v1/pair/ack" {
        let authorization = header(&req, hyper::header::AUTHORIZATION)
            .and_then(|value| value.strip_prefix("Bearer "))
            .filter(|value| value.len() == 64 && value.bytes().all(|byte| byte.is_ascii_hexdigit()))
            .map(str::to_string);
        let Some(token) = authorization.as_deref() else {
            return error(
                StatusCode::UNAUTHORIZED,
                "PAIR_ACK_REJECTED",
                "Token ghép đôi không hợp lệ.",
                &origin,
                &id,
                false,
            );
        };
        let content_type = req
            .headers()
            .get(CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        if content_type.split(';').next().unwrap_or("").trim() != "application/json" {
            return error(
                StatusCode::UNSUPPORTED_MEDIA_TYPE,
                "CONTENT_TYPE_REQUIRED",
                "Yêu cầu Content-Type application/json.",
                &origin,
                &id,
                false,
            );
        }
        let bytes = match bounded_body(req.into_body()).await {
            Ok(v) => v,
            Err(_) => {
                return error(
                    StatusCode::PAYLOAD_TOO_LARGE,
                    "BODY_TOO_LARGE_OR_INVALID",
                    "Nội dung quá lớn hoặc không hợp lệ.",
                    &origin,
                    &id,
                    false,
                )
            }
        };
        let value: Value = match serde_json::from_slice(&bytes) {
            Ok(v) => v,
            Err(_) => {
                return error(
                    StatusCode::BAD_REQUEST,
                    "INVALID_JSON",
                    "JSON không hợp lệ.",
                    &origin,
                    &id,
                    false,
                )
            }
        };
        let Some(obj) = value.as_object() else {
            return error(
                StatusCode::BAD_REQUEST,
                "INVALID_REQUEST",
                "Body phải là JSON object.",
                &origin,
                &id,
                false,
            );
        };
        let pair_id = obj.get("requestId").and_then(Value::as_str).unwrap_or("");
        if obj.len() != 1
            || !pair_id.starts_with("pair-")
            || pair_id.len() != 37
            || !pair_id[5..].bytes().all(|byte| byte.is_ascii_hexdigit())
        {
            return error(
                StatusCode::BAD_REQUEST,
                "INVALID_PAIR_REQUEST",
                "Mã yêu cầu ghép đôi không hợp lệ.",
                &origin,
                &id,
                false,
            );
        }
        match state.pairing.acknowledge_pair(pair_id, token) {
            Ok(()) => reply(
                StatusCode::OK,
                json!({"status":"paired","expiresInSeconds":8*60*60}),
                &origin,
                &id,
            ),
            Err(_) => error(
                StatusCode::UNAUTHORIZED,
                "PAIR_ACK_REJECTED",
                "Không thể xác nhận phiên ghép đôi; yêu cầu có thể đã hết hạn hoặc bị từ chối.",
                &origin,
                &id,
                false,
            ),
        }
    } else {
        error(
            StatusCode::NOT_FOUND,
            "NOT_FOUND",
            "Endpoint chưa được mở trong giai đoạn bridge hiện tại.",
            &origin,
            &id,
            false,
        )
    }
}

pub fn start(pairing: RemoteAccessManager) -> Result<(), String> {
    let listener = StdTcpListener::bind(("127.0.0.1", LOOPBACK_BRIDGE_PORT))
        .map_err(|e| format!("Không mở được loopback bridge: {e}"))?;
    listener
        .set_nonblocking(true)
        .map_err(|e| format!("Không cấu hình được loopback bridge: {e}"))?;
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .worker_threads(2)
        .enable_all()
        .build()
        .map_err(|e| format!("Không khởi tạo được bridge runtime: {e}"))?;
    let state = Arc::new(State::new(pairing));
    std::thread::Builder::new()
        .name("avp-loopback-bridge".into())
        .spawn(move || {
            runtime.block_on(async move {
                let Ok(listener) = TcpListener::from_std(listener) else {
                    return;
                };
                let slots = Arc::new(Semaphore::new(MAX_CONNECTIONS));
                loop {
                    let Ok((stream, peer)) = listener.accept().await else {
                        continue;
                    };
                    let Ok(permit) = slots.clone().try_acquire_owned() else {
                        drop(stream);
                        continue;
                    };
                    let state = state.clone();
                    tokio::spawn(async move {
                        let service = service_fn(move |req: Request<Incoming>| {
                            let state = state.clone();
                            async move {
                                let result =
                                    tokio::time::timeout(REQUEST_TIMEOUT, handle(req, state, peer))
                                        .await;
                                let response = result.unwrap_or_else(|_| {
                                    error(
                                        StatusCode::REQUEST_TIMEOUT,
                                        "REQUEST_TIMEOUT",
                                        "Yêu cầu quá thời gian xử lý.",
                                        ALLOWED_ORIGIN,
                                        "timeout",
                                        true,
                                    )
                                });
                                Ok::<Reply, Infallible>(response)
                            }
                        });
                        let _permit = permit;
                        let mut http = http1::Builder::new();
                        http.timer(TokioTimer::new())
                            .header_read_timeout(Duration::from_secs(5))
                            .max_headers(32)
                            .max_header_size(16 * 1024)
                            .max_buf_size(16 * 1024)
                            .keep_alive(false);
                        let _ = http.serve_connection(TokioIo::new(stream), service).await;
                    });
                }
            });
        })
        .map_err(|e| format!("Không khởi chạy được loopback bridge: {e}"))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpStream;
    fn start_test_server(pairing: RemoteAccessManager) -> SocketAddr {
        let listener = StdTcpListener::bind(("127.0.0.1", 0)).unwrap();
        let address = listener.local_addr().unwrap();
        listener.set_nonblocking(true).unwrap();
        let state = Arc::new(State::with_expected_host(
            pairing,
            Some("desktop.tailnet.ts.net".to_string()),
        ));
        std::thread::spawn(move || {
            let runtime = tokio::runtime::Builder::new_multi_thread()
                .worker_threads(1)
                .enable_all()
                .build()
                .unwrap();
            runtime.block_on(async move {
                let listener = TcpListener::from_std(listener).unwrap();
                let slots = Arc::new(Semaphore::new(MAX_CONNECTIONS));
                loop {
                    let Ok((stream, peer)) = listener.accept().await else {
                        continue;
                    };
                    let Ok(permit) = slots.clone().try_acquire_owned() else {
                        drop(stream);
                        continue;
                    };
                    let state = state.clone();
                    tokio::spawn(async move {
                        let service = service_fn(move |req: Request<Incoming>| {
                            let state = state.clone();
                            async move {
                                let result =
                                    tokio::time::timeout(REQUEST_TIMEOUT, handle(req, state, peer))
                                        .await;
                                let response = result.unwrap_or_else(|_| {
                                    error(
                                        StatusCode::REQUEST_TIMEOUT,
                                        "REQUEST_TIMEOUT",
                                        "Yêu cầu quá thời gian xử lý.",
                                        ALLOWED_ORIGIN,
                                        "timeout",
                                        true,
                                    )
                                });
                                Ok::<Reply, Infallible>(response)
                            }
                        });
                        let _permit = permit;
                        let mut http = http1::Builder::new();
                        http.timer(TokioTimer::new())
                            .header_read_timeout(Duration::from_secs(5))
                            .max_headers(32)
                            .max_header_size(16 * 1024)
                            .max_buf_size(16 * 1024)
                            .keep_alive(false);
                        let _ = http.serve_connection(TokioIo::new(stream), service).await;
                    });
                }
            });
        });
        address
    }

    fn send_http(
        address: SocketAddr,
        method: &str,
        path: &str,
        host: &str,
        origin: Option<&str>,
        login: Option<&str>,
        extra_headers: &[(&str, &str)],
        body: &str,
    ) -> (u16, Value) {
        let mut stream = TcpStream::connect(address).unwrap();
        stream
            .set_read_timeout(Some(Duration::from_secs(5)))
            .unwrap();
        let mut request =
            format!("{method} {path} HTTP/1.1\r\nHost: {host}\r\nConnection: close\r\n");
        if let Some(origin) = origin {
            request.push_str(&format!("Origin: {origin}\r\n"));
        }
        if let Some(login) = login {
            request.push_str(&format!("Tailscale-User-Login: {login}\r\n"));
        }
        for (name, value) in extra_headers {
            request.push_str(&format!("{name}: {value}\r\n"));
        }
        if !body.is_empty() {
            request.push_str(&format!(
                "Content-Type: application/json\r\nContent-Length: {}\r\n",
                body.len()
            ));
        }
        request.push_str("\r\n");
        request.push_str(body);
        stream.write_all(request.as_bytes()).unwrap();
        let mut response = Vec::new();
        stream.read_to_end(&mut response).unwrap();
        let response = String::from_utf8(response).unwrap();
        let (headers, body) = response.split_once("\r\n\r\n").unwrap();
        let status = headers
            .lines()
            .next()
            .unwrap()
            .split_whitespace()
            .nth(1)
            .unwrap()
            .parse()
            .unwrap();
        let value = serde_json::from_str(body).unwrap_or(Value::Null);
        (status, value)
    }

    #[test]
    fn loopback_http_enforces_host_origin_and_pairing_acknowledgement() {
        let pairing = RemoteAccessManager::default();
        let code = pairing.create_pairing_code().unwrap();
        let address = start_test_server(pairing.clone());

        let (status, _) = send_http(
            address,
            "GET",
            "/api/v1/health",
            "desktop.tailnet.ts.net",
            Some(ALLOWED_ORIGIN),
            Some("owner@example.com"),
            &[],
            "",
        );
        assert_eq!(status, 200);

        let (status, _) = send_http(
            address,
            "GET",
            "/api/v1/health",
            "other.tailnet.ts.net",
            Some(ALLOWED_ORIGIN),
            Some("owner@example.com"),
            &[],
            "",
        );
        assert_eq!(status, 400);

        let (status, _) = send_http(
            address,
            "GET",
            "/api/v1/health",
            "desktop.tailnet.ts.net",
            Some("https://attacker.example"),
            Some("owner@example.com"),
            &[],
            "",
        );
        assert_eq!(status, 403);

        let exchange_body = json!({
            "code": code,
            "clientName": "iPhone Integration Test",
            "clientRequestId": "integration-test-request-0001"
        })
        .to_string();
        let (status, exchange) = send_http(
            address,
            "POST",
            "/api/v1/pair/exchange",
            "desktop.tailnet.ts.net",
            Some(ALLOWED_ORIGIN),
            Some("owner@example.com"),
            &[],
            &exchange_body,
        );
        assert_eq!(status, 202);
        let request_id = exchange["requestId"].as_str().unwrap().to_string();
        pairing.approve_pair(&request_id).unwrap();

        let poll_body = json!({"requestId": request_id}).to_string();
        let (status, poll) = send_http(
            address,
            "POST",
            "/api/v1/pair/poll",
            "desktop.tailnet.ts.net",
            Some(ALLOWED_ORIGIN),
            Some("owner@example.com"),
            &[],
            &poll_body,
        );
        assert_eq!(status, 200);
        let token = poll["sessionToken"].as_str().unwrap().to_string();
        assert!(pairing.validate_session(&token).is_err());

        let ack_body = json!({"requestId": request_id}).to_string();
        let authorization = format!("Bearer {token}");
        let (status, _) = send_http(
            address,
            "POST",
            "/api/v1/pair/ack",
            "desktop.tailnet.ts.net",
            Some(ALLOWED_ORIGIN),
            Some("owner@example.com"),
            &[("Authorization", authorization.as_str())],
            &ack_body,
        );
        assert_eq!(status, 200);
        assert!(pairing.validate_session(&token).is_ok());

        let (status, _) = send_http(
            address,
            "POST",
            "/api/v1/pair/ack",
            "desktop.tailnet.ts.net",
            Some(ALLOWED_ORIGIN),
            Some("owner@example.com"),
            &[("Authorization", authorization.as_str())],
            &ack_body,
        );
        assert_eq!(status, 200);
    }

    #[test]
    fn only_tailnet_fqdn_hosts_are_accepted() {
        assert!(valid_host("desktop.tailnet.ts.net"));
        assert!(!valid_host("localhost:39741"));
        assert!(!valid_host("desktop.example.com"));
        assert!(!valid_host("desktop..ts.net"));
        assert!(!valid_host("desktop.tailnet.ts.net."));
    }
    #[test]
    fn tailscale_identity_header_is_validated() {
        assert!(valid_login("owner@example.com"));
        assert!(!valid_login(""));
        assert!(!valid_login("bad login"));
        assert!(!valid_login("bad\nlogin"));
    }
    #[test]
    fn cors_preflight_is_allowlisted() {
        assert!(valid_cors_headers("authorization, content-type"));
        assert!(valid_cors_headers(""));
        assert!(!valid_cors_headers("authorization, x-arbitrary-header"));
    }

    #[test]
    fn exact_host_pin_rejects_other_tailnet_machines() {
        let pin = normalize_expected_host(" TuAn.example-tailnet.ts.net ");
        assert_eq!(pin.as_deref(), Some("tuan.example-tailnet.ts.net"));
        assert!(host_matches_pin(
            "TUAN.example-tailnet.ts.net",
            pin.as_deref()
        ));
        assert!(!host_matches_pin(
            "other.example-tailnet.ts.net",
            pin.as_deref()
        ));
        assert!(!host_matches_pin(
            "tuan.example-tailnet.ts.net.",
            pin.as_deref()
        ));
        assert!(!host_matches_pin("tuan.example-tailnet.ts.net", None));
        assert!(normalize_expected_host("localhost").is_none());
        assert!(normalize_expected_host("tuan.example-tailnet.ts.net.").is_none());
    }

    #[test]
    fn rate_limiter_caps_requests_per_loopback_peer() {
        let limiter = RateLimiter::default();
        for _ in 0..MAX_PER_MINUTE {
            assert!(limiter.allow("peer:127.0.0.1", MAX_PER_MINUTE));
        }
        assert!(!limiter.allow("peer:127.0.0.1", MAX_PER_MINUTE));
    }

    #[test]
    fn rate_limiter_caps_requests_per_tailscale_identity() {
        let limiter = RateLimiter::default();
        for _ in 0..MAX_PER_IDENTITY_PER_MINUTE {
            assert!(limiter.allow("identity:owner@example.com", MAX_PER_IDENTITY_PER_MINUTE));
        }
        assert!(!limiter.allow("identity:owner@example.com", MAX_PER_IDENTITY_PER_MINUTE));
        assert!(limiter.allow("identity:other@example.com", MAX_PER_IDENTITY_PER_MINUTE));
    }
}
