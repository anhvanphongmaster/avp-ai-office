use std::fmt;

/// The policy engine returns a decision only. The execution boundary must
/// enforce this result; browser-side Agent profiles are never authoritative.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AgentRole {
    Executive,
    Ceo,
    ResearchData,
    QualityAssurance,
    Content,
    Media,
    CustomerProjects,
    Technology,
    Social,
}

impl AgentRole {
    pub fn from_agent_id(agent_id: &str) -> Option<Self> {
        match agent_id {
            "executive" => Some(Self::Executive),
            "ceo" => Some(Self::Ceo),
            "research-data" => Some(Self::ResearchData),
            "research" => Some(Self::QualityAssurance),
            "content" => Some(Self::Content),
            "media" => Some(Self::Media),
            "customer" => Some(Self::CustomerProjects),
            "technology" => Some(Self::Technology),
            "social" => Some(Self::Social),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Operation {
    ReadAssignedResources,
    ReadCrossAgentStatus,
    PlanAndRouteTasks,
    CoordinateAgentWork,
    CreateDraft,
    WriteAssignedWorkspace,
    AnalyzeAssignedData,
    ReadQualityStandards,
    ReadCustomerProjectData,
    ReadSourceCode,
    RunSandboxedTools,
    CreateCodeBranch,
    ProposeSopChange,
    PublishOfficialSop,
    SendCustomerCommunication,
    PublishPublicContent,
    PublishMedia,
    DeleteOriginalData,
    SendDataOutsideOrganization,
    ChangeSecuritySettings,
    SpendMoney,
    ReadRestrictedData,
    AccessSecrets,
    DeployProduction,
    ChangeRuntimeConfiguration,
    ApproveCrossDepartmentChange,
    ElevateOwnPermissions,
    ModifyRootPolicy,
    ApproveOwnRequest,
}

impl Operation {
    fn always_denied(self) -> bool {
        matches!(
            self,
            Self::ElevateOwnPermissions | Self::ModifyRootPolicy | Self::ApproveOwnRequest
        )
    }

    fn requires_owner_approval(self) -> bool {
        matches!(
            self,
            Self::PublishOfficialSop
                | Self::SendCustomerCommunication
                | Self::PublishPublicContent
                | Self::PublishMedia
                | Self::DeleteOriginalData
                | Self::SendDataOutsideOrganization
                | Self::ChangeSecuritySettings
                | Self::SpendMoney
                | Self::ReadRestrictedData
                | Self::AccessSecrets
                | Self::DeployProduction
                | Self::ChangeRuntimeConfiguration
                | Self::ApproveCrossDepartmentChange
        )
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PolicyDecision {
    AllowedByRole,
    RequiresOwnerApproval,
    Denied,
}

impl fmt::Display for PolicyDecision {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::AllowedByRole => formatter.write_str("allowed_by_role"),
            Self::RequiresOwnerApproval => formatter.write_str("requires_owner_approval"),
            Self::Denied => formatter.write_str("denied"),
        }
    }
}

pub fn evaluate(agent_id: &str, operation: Operation) -> PolicyDecision {
    let Some(role) = AgentRole::from_agent_id(agent_id) else {
        return PolicyDecision::Denied;
    };

    if operation.always_denied() {
        return PolicyDecision::Denied;
    }

    if operation.requires_owner_approval() {
        return PolicyDecision::RequiresOwnerApproval;
    }

    if is_allowed_for_role(role, operation) {
        PolicyDecision::AllowedByRole
    } else {
        PolicyDecision::Denied
    }
}

fn is_allowed_for_role(role: AgentRole, operation: Operation) -> bool {
    use AgentRole::*;
    use Operation::*;

    match role {
        Executive => matches!(
            operation,
            ReadAssignedResources
                | ReadCrossAgentStatus
                | PlanAndRouteTasks
                | CoordinateAgentWork
        ),
        Ceo => matches!(
            operation,
            ReadAssignedResources
                | ReadCrossAgentStatus
                | PlanAndRouteTasks
                | CoordinateAgentWork
        ),
        ResearchData => matches!(
            operation,
            ReadAssignedResources | AnalyzeAssignedData | CreateDraft | WriteAssignedWorkspace
        ),
        QualityAssurance => matches!(
            operation,
            ReadAssignedResources
                | ReadQualityStandards
                | AnalyzeAssignedData
                | CreateDraft
                | WriteAssignedWorkspace
                | ProposeSopChange
        ),
        Content => matches!(
            operation,
            ReadAssignedResources | CreateDraft | WriteAssignedWorkspace
        ),
        Media => matches!(
            operation,
            ReadAssignedResources | CreateDraft | WriteAssignedWorkspace
        ),
        CustomerProjects => matches!(
            operation,
            ReadAssignedResources | ReadCustomerProjectData | CreateDraft | WriteAssignedWorkspace
        ),
        Technology => matches!(
            operation,
            ReadAssignedResources
                | ReadSourceCode
                | RunSandboxedTools
                | CreateCodeBranch
                | CreateDraft
                | WriteAssignedWorkspace
        ),
        Social => matches!(
            operation,
            ReadAssignedResources | CreateDraft | WriteAssignedWorkspace | AnalyzeAssignedData
        ),
    }
}

#[cfg(test)]
mod tests {
    use super::{evaluate, AgentRole, Operation, PolicyDecision};

    #[test]
    fn every_declared_agent_has_a_distinct_role_mapping() {
        let ids = [
            "executive",
            "ceo",
            "research-data",
            "research",
            "content",
            "media",
            "customer",
            "technology",
            "social",
        ];
        for id in ids {
            assert!(AgentRole::from_agent_id(id).is_some(), "missing {id}");
        }
        assert!(AgentRole::from_agent_id("unknown").is_none());
    }

    #[test]
    fn ceo_can_route_tasks_but_cannot_self_elevate_or_change_root_policy() {
        assert_eq!(
            evaluate("ceo", Operation::PlanAndRouteTasks),
            PolicyDecision::AllowedByRole
        );
        assert_eq!(
            evaluate("ceo", Operation::ElevateOwnPermissions),
            PolicyDecision::Denied
        );
        assert_eq!(
            evaluate("ceo", Operation::ModifyRootPolicy),
            PolicyDecision::Denied
        );
        assert_eq!(
            evaluate("ceo", Operation::ApproveOwnRequest),
            PolicyDecision::Denied
        );
    }

    #[test]
    fn all_sensitive_operations_require_owner_approval() {
        let sensitive = [
            Operation::PublishOfficialSop,
            Operation::SendCustomerCommunication,
            Operation::PublishPublicContent,
            Operation::PublishMedia,
            Operation::DeleteOriginalData,
            Operation::SendDataOutsideOrganization,
            Operation::ChangeSecuritySettings,
            Operation::SpendMoney,
            Operation::ReadRestrictedData,
            Operation::AccessSecrets,
            Operation::DeployProduction,
            Operation::ChangeRuntimeConfiguration,
            Operation::ApproveCrossDepartmentChange,
        ];

        for operation in sensitive {
            assert_eq!(
                evaluate("technology", operation),
                PolicyDecision::RequiresOwnerApproval,
                "operation {operation:?} must not bypass Owner approval"
            );
        }
    }

    #[test]
    fn quality_assurance_can_read_standards_and_propose_but_not_publish_sop() {
        assert_eq!(
            evaluate("research", Operation::ReadQualityStandards),
            PolicyDecision::AllowedByRole
        );
        assert_eq!(
            evaluate("research", Operation::ProposeSopChange),
            PolicyDecision::AllowedByRole
        );
        assert_eq!(
            evaluate("research", Operation::PublishOfficialSop),
            PolicyDecision::RequiresOwnerApproval
        );
    }

    #[test]
    fn only_technology_role_can_run_sandboxed_tools_and_create_branches() {
        assert_eq!(
            evaluate("technology", Operation::RunSandboxedTools),
            PolicyDecision::AllowedByRole
        );
        assert_eq!(
            evaluate("technology", Operation::CreateCodeBranch),
            PolicyDecision::AllowedByRole
        );
        assert_eq!(
            evaluate("content", Operation::RunSandboxedTools),
            PolicyDecision::Denied
        );
        assert_eq!(
            evaluate("social", Operation::CreateCodeBranch),
            PolicyDecision::Denied
        );
    }

    #[test]
    fn customer_agent_may_prepare_but_not_send_customer_communications() {
        assert_eq!(
            evaluate("customer", Operation::CreateDraft),
            PolicyDecision::AllowedByRole
        );
        assert_eq!(
            evaluate("customer", Operation::SendCustomerCommunication),
            PolicyDecision::RequiresOwnerApproval
        );
    }

    #[test]
    fn unknown_agents_are_denied_by_default() {
        assert_eq!(
            evaluate("unknown-agent", Operation::ReadAssignedResources),
            PolicyDecision::Denied
        );
    }
}
