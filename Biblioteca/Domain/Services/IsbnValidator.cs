namespace Biblioteca.Domain.Services
{
    public static class IsbnValidator
    {
        public static string? Normalize(string? isbn)
        {
            if (string.IsNullOrWhiteSpace(isbn))
                return null;

            var chars = isbn.Where(c => c != '-' && !char.IsWhiteSpace(c)).ToArray();
            if (chars.Length == 0)
                return null;

            return new string(chars).ToUpperInvariant();
        }

        public static bool IsValidIsbn10(string? isbn)
        {
            var normalized = Normalize(isbn);
            if (normalized is null || normalized.Length != 10)
                return false;

            var sum = 0;
            for (var i = 0; i < 9; i++)
            {
                if (!char.IsDigit(normalized[i]))
                    return false;

                sum += (normalized[i] - '0') * (10 - i);
            }

            var lastChar = normalized[9];
            if (lastChar == 'X')
                sum += 10;
            else if (char.IsDigit(lastChar))
                sum += lastChar - '0';
            else
                return false;

            return sum % 11 == 0;
        }

        public static bool IsValidIsbn13(string? isbn)
        {
            var normalized = Normalize(isbn);
            if (normalized is null || normalized.Length != 13)
                return false;

            if (!normalized.StartsWith("978", StringComparison.Ordinal) &&
                !normalized.StartsWith("979", StringComparison.Ordinal))
            {
                return false;
            }

            var sum = 0;
            for (var i = 0; i < 12; i++)
            {
                if (!char.IsDigit(normalized[i]))
                    return false;

                var digit = normalized[i] - '0';
                sum += (i % 2 == 0) ? digit : digit * 3;
            }

            if (!char.IsDigit(normalized[12]))
                return false;

            var checkDigit = (10 - (sum % 10)) % 10;
            return checkDigit == (normalized[12] - '0');
        }
    }
}
