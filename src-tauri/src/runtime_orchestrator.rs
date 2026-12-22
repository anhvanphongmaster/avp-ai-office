//! Deterministic routing policy for AVP's two independent runtime lanes.
//!
//! This module deliberately does not perform network discovery, heartbeat,
//! authentication, lease acquisition or task dispatch. Callers must supply
//! authenticated machine health and provider readiness. A route is only a
//! candidate; the native scheduler must still acquire the lane's exclusive
//! fencing lease before claiming work.

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum MachineId {
    Doan,
    Tuan,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum RuntimeLane {
    Normal,
    Codex,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum MachineAvailability {
    Online,
    ConfirmedUnavailable,
    Unknown,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum RuntimeReadiness {
    Ready,
    SignedOut,
    Disconnected,
    UsageLimited,
    Error,
    Unknown,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct MachineRuntimeStatus {
    pub machine: MachineId,
    pub availability: MachineAvailability,
    pub normal: RuntimeReadiness,
    pub codex: RuntimeReadiness,
}

impl MachineRuntimeStatus {
    pub fn readiness(self, lane: RuntimeLane) -> RuntimeReadiness {
        match lane {
            RuntimeLane::Normal => self.normal,
            RuntimeLane::Codex => self.codex,
        }
    }

    pub fn can_host(self, lane: RuntimeLane) -> bool {
        self.availability == MachineAvailability::Online
            && self.readiness(lane) == RuntimeReadiness::Ready
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum RouteState {
    Ready,
    PausedMachineUnknown,
    PausedNoMachine,
    PausedRuntimeNotReady,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct LaneRoute {
    pub lane: RuntimeLane,
    pub host: Option<MachineId>,
    pub is_failover: bool,
    pub state: RouteState,
    /// The caller must acquire the lane's exclusive lease/fencing epoch.
    pub lease_required: bool,
}

pub fn default_host(lane: RuntimeLane) -> MachineId {
    match lane {
        RuntimeLane::Normal => MachineId::Doan,
        RuntimeLane::Codex => MachineId::Tuan,
    }
}

fn other(machine: MachineId) -> MachineId {
    match machine {
        MachineId::Doan => MachineId::Tuan,
        MachineId::Tuan => MachineId::Doan,
    }
}

fn status_for(
    machine: MachineId,
    doan: MachineRuntimeStatus,
    tuan: MachineRuntimeStatus,
) -> MachineRuntimeStatus {
    match machine {
        MachineId::Doan => doan,
        MachineId::Tuan => tuan,
    }
}

/// Selects the default host when both are ready, or the other ready machine
/// after the default host is confirmed unavailable/not runtime-ready.
/// Unknown machine health never triggers failover by itself.
pub fn route_lane(
    lane: RuntimeLane,
    doan: MachineRuntimeStatus,
    tuan: MachineRuntimeStatus,
) -> LaneRoute {
    let preferred = default_host(lane);
    let fallback = other(preferred);
    let primary = status_for(preferred, doan, tuan);
    let secondary = status_for(fallback, doan, tuan);

    if primary.availability == MachineAvailability::Unknown {
        return LaneRoute {
            lane,
            host: None,
            is_failover: false,
            state: RouteState::PausedMachineUnknown,
            lease_required: true,
        };
    }

    if primary.can_host(lane) {
        return LaneRoute {
            lane,
            host: Some(preferred),
            is_failover: false,
            state: RouteState::Ready,
            lease_required: true,
        };
    }

    if secondary.availability == MachineAvailability::Unknown {
        return LaneRoute {
            lane,
            host: None,
            is_failover: false,
            state: RouteState::PausedMachineUnknown,
            lease_required: true,
        };
    }

    if secondary.can_host(lane) {
        return LaneRoute {
            lane,
            host: Some(fallback),
            is_failover: true,
            state: RouteState::Ready,
            lease_required: true,
        };
    }

    let no_machine_online = doan.availability == MachineAvailability::ConfirmedUnavailable
        && tuan.availability == MachineAvailability::ConfirmedUnavailable;

    LaneRoute {
        lane,
        host: None,
        is_failover: false,
        state: if no_machine_online {
            RouteState::PausedNoMachine
        } else {
            RouteState::PausedRuntimeNotReady
        },
        lease_required: true,
    }
}

pub fn route_both_lanes(
    doan: MachineRuntimeStatus,
    tuan: MachineRuntimeStatus,
) -> [LaneRoute; 2] {
    [
        route_lane(RuntimeLane::Normal, doan, tuan),
        route_lane(RuntimeLane::Codex, doan, tuan),
    ]
}

#[cfg(test)]
mod tests {
    use super::{
        route_both_lanes, route_lane, MachineAvailability, MachineId, MachineRuntimeStatus,
        RouteState, RuntimeLane, RuntimeReadiness,
    };

    fn machine(
        machine: MachineId,
        availability: MachineAvailability,
        normal: RuntimeReadiness,
        codex: RuntimeReadiness,
    ) -> MachineRuntimeStatus {
        MachineRuntimeStatus {
            machine,
            availability,
            normal,
            codex,
        }
    }

    fn both_ready() -> (MachineRuntimeStatus, MachineRuntimeStatus) {
        (
            machine(
                MachineId::Doan,
                MachineAvailability::Online,
                RuntimeReadiness::Ready,
                RuntimeReadiness::Ready,
            ),
            machine(
                MachineId::Tuan,
                MachineAvailability::Online,
                RuntimeReadiness::Ready,
                RuntimeReadiness::Ready,
            ),
        )
    }

    #[test]
    fn both_online_use_the_user_selected_default_lane_hosts() {
        let (doan, tuan) = both_ready();
        let routes = route_both_lanes(doan, tuan);
        assert_eq!(routes[0].host, Some(MachineId::Doan));
        assert!(!routes[0].is_failover);
        assert_eq!(routes[1].host, Some(MachineId::Tuan));
        assert!(!routes[1].is_failover);
    }

    #[test]
    fn doan_loss_moves_normal_to_tuan_while_codex_stays_on_tuan() {
        let (_, mut tuan) = both_ready();
        let doan = machine(
            MachineId::Doan,
            MachineAvailability::ConfirmedUnavailable,
            RuntimeReadiness::Disconnected,
            RuntimeReadiness::Disconnected,
        );
        tuan.normal = RuntimeReadiness::Ready;
        let routes = route_both_lanes(doan, tuan);
        assert_eq!(routes[0].host, Some(MachineId::Tuan));
        assert!(routes[0].is_failover);
        assert_eq!(routes[1].host, Some(MachineId::Tuan));
        assert!(!routes[1].is_failover);
    }

    #[test]
    fn tuan_loss_moves_codex_to_doan_while_normal_stays_on_doan() {
        let (doan, _) = both_ready();
        let tuan = machine(
            MachineId::Tuan,
            MachineAvailability::ConfirmedUnavailable,
            RuntimeReadiness::Disconnected,
            RuntimeReadiness::Disconnected,
        );
        let routes = route_both_lanes(doan, tuan);
        assert_eq!(routes[0].host, Some(MachineId::Doan));
        assert!(!routes[0].is_failover);
        assert_eq!(routes[1].host, Some(MachineId::Doan));
        assert!(routes[1].is_failover);
    }

    #[test]
    fn one_online_machine_can_host_both_lanes_when_both_adapters_are_ready() {
        let doan = machine(
            MachineId::Doan,
            MachineAvailability::Online,
            RuntimeReadiness::Ready,
            RuntimeReadiness::Ready,
        );
        let tuan = machine(
            MachineId::Tuan,
            MachineAvailability::ConfirmedUnavailable,
            RuntimeReadiness::Disconnected,
            RuntimeReadiness::Disconnected,
        );
        let routes = route_both_lanes(doan, tuan);
        assert_eq!(routes[0].host, Some(MachineId::Doan));
        assert_eq!(routes[1].host, Some(MachineId::Doan));
        assert!(routes[1].is_failover);
    }

    #[test]
    fn unknown_health_never_triggers_automatic_failover() {
        let (mut doan, tuan) = both_ready();
        doan.availability = MachineAvailability::Unknown;
        let route = route_lane(RuntimeLane::Normal, doan, tuan);
        assert_eq!(route.host, None);
        assert_eq!(route.state, RouteState::PausedMachineUnknown);
    }

    #[test]
    fn fallback_must_be_online_and_provider_ready() {
        let doan = machine(
            MachineId::Doan,
            MachineAvailability::ConfirmedUnavailable,
            RuntimeReadiness::Disconnected,
            RuntimeReadiness::Disconnected,
        );
        let tuan = machine(
            MachineId::Tuan,
            MachineAvailability::Online,
            RuntimeReadiness::SignedOut,
            RuntimeReadiness::Ready,
        );
        let route = route_lane(RuntimeLane::Normal, doan, tuan);
        assert_eq!(route.host, None);
        assert_eq!(route.state, RouteState::PausedRuntimeNotReady);
    }

    #[test]
    fn both_machines_offline_pauses_both_lanes() {
        let offline = |machine_id| {
            machine(
                machine_id,
                MachineAvailability::ConfirmedUnavailable,
                RuntimeReadiness::Disconnected,
                RuntimeReadiness::Disconnected,
            )
        };
        let routes = route_both_lanes(offline(MachineId::Doan), offline(MachineId::Tuan));
        assert!(routes.iter().all(|route| route.host.is_none()));
        assert!(routes
            .iter()
            .all(|route| route.state == RouteState::PausedNoMachine));
    }

    #[test]
    fn every_route_requires_a_fencing_lease_before_dispatch() {
        let (doan, tuan) = both_ready();
        for route in route_both_lanes(doan, tuan) {
            assert!(route.lease_required);
        }
    }
}
