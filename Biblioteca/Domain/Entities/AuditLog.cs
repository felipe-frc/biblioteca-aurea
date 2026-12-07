namespace Biblioteca.Domain.Entities
{
    public class AuditLog
    {
        public const int OperationTypeMaxLength = 80;
        public const int ActorIdentifierMaxLength = 100;
        public const int ActorRoleMaxLength = 40;
        public const int EntityNameMaxLength = 80;
        public const int EntityIdMaxLength = 64;
        public const int CorrelationIdMaxLength = 64;
        public const int OutcomeMaxLength = 32;
        public const int SummaryMaxLength = 300;

        public long Id { get; private set; }

        public string OperationType { get; private set; } = string.Empty;

        public DateTime OccurredAtUtc { get; private set; }

        public string? ActorIdentifier { get; private set; }

        public string? ActorRole { get; private set; }

        public string EntityName { get; private set; } = string.Empty;

        public string? EntityId { get; private set; }

        public string? CorrelationId { get; private set; }

        public string Outcome { get; private set; } = string.Empty;

        public string? Summary { get; private set; }

        protected AuditLog()
        {
        }

        public AuditLog(
            string operationType,
            string entityName,
            string? entityId,
            string outcome,
            string? actorIdentifier = null,
            string? actorRole = null,
            string? correlationId = null,
            string? summary = null)
        {
            if (string.IsNullOrWhiteSpace(operationType))
                throw new ArgumentException("O tipo de operação é obrigatório.", nameof(operationType));

            if (string.IsNullOrWhiteSpace(entityName))
                throw new ArgumentException("O nome da entidade é obrigatório.", nameof(entityName));

            if (string.IsNullOrWhiteSpace(outcome))
                throw new ArgumentException("O resultado da operação é obrigatório.", nameof(outcome));

            OperationType = Truncate(operationType.Trim(), OperationTypeMaxLength)!;
            EntityName = Truncate(entityName.Trim(), EntityNameMaxLength)!;
            EntityId = Truncate(entityId, EntityIdMaxLength);
            Outcome = Truncate(outcome.Trim(), OutcomeMaxLength)!;
            ActorIdentifier = Truncate(actorIdentifier, ActorIdentifierMaxLength);
            ActorRole = Truncate(actorRole, ActorRoleMaxLength);
            CorrelationId = Truncate(correlationId, CorrelationIdMaxLength);
            Summary = Truncate(summary, SummaryMaxLength);
            OccurredAtUtc = DateTime.UtcNow;
        }

        private static string? Truncate(string? value, int maxLength)
        {
            if (string.IsNullOrWhiteSpace(value))
                return null;

            var trimmed = value.Trim();
            return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
        }
    }
}
