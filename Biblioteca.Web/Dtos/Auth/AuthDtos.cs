using System.ComponentModel.DataAnnotations;

namespace Biblioteca.Web.Dtos.Auth;

public sealed class LoginRequestDto
{
    [Required(ErrorMessage = "O identificador (usuário ou e-mail) é obrigatório.")]
    [StringLength(254)]
    public string Identificador { get; init; } = string.Empty;

    [Required(ErrorMessage = "A senha é obrigatória.")]
    [StringLength(256)]
    public string Senha { get; init; } = string.Empty;

    public bool LembrarMe { get; init; }
}

public sealed class SessionResponseDto
{
    public bool Autenticado { get; init; }

    public string? Nome { get; init; }

    public string? Papel { get; init; }

    public int? UsuarioId { get; init; }
}

public sealed class ChangePasswordRequestDto
{
    [Required(ErrorMessage = "A senha atual é obrigatória.")]
    [StringLength(256)]
    public string SenhaAtual { get; init; } = string.Empty;

    [Required(ErrorMessage = "A nova senha é obrigatória.")]
    [StringLength(256)]
    public string NovaSenha { get; init; } = string.Empty;
}

public sealed class AntiforgeryTokenResponseDto
{
    public string HeaderName { get; init; } = "X-CSRF-TOKEN";

    public string RequestToken { get; init; } = string.Empty;
}
