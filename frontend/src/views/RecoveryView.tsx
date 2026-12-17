import { useState, type FormEvent } from 'react';
import { apiBaseUrl } from '../api/base';
export function RecoveryView() {
  const reset = location.pathname === '/admin/restablecer';
  const token = new URLSearchParams(location.search).get('token');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    if (reset && (!token || data.password !== data.passwordConfirmation)) {
      setError(
        !token ? 'El enlace de recuperación está incompleto.' : 'Las contraseñas no coinciden.',
      );
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(
        apiBaseUrl + '/auth/' + (reset ? 'reset-password' : 'forgot-password'),
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(reset ? { ...data, token } : data),
        },
      );
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message || 'Solicitud rechazada.');
      setMessage(body.data.message);
      if (reset) history.replaceState(history.state, '', location.pathname);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo completar la solicitud.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="admin-login page-section">
      <form className="admin-login-card" onSubmit={submit}>
        <h1>{reset ? 'Restablecer contraseña' : 'Recuperar contraseña'}</h1>
        {error && <p role="alert">{error}</p>}
        {message ? (
          <p role="status">{message}</p>
        ) : (
          <>
            {reset ? (
              <>
                <label>
                  Nueva contraseña
                  <input
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={12}
                    maxLength={256}
                  />
                </label>
                <label>
                  Confirmar contraseña
                  <input
                    name="passwordConfirmation"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={12}
                    maxLength={256}
                  />
                </label>
              </>
            ) : (
              <label>
                Correo electrónico
                <input name="email" type="email" autoComplete="email" required />
              </label>
            )}
            <button disabled={busy}>{reset ? 'Guardar contraseña' : 'Enviar enlace'}</button>
          </>
        )}
        <a href="/admin">Volver al inicio de sesión</a>
      </form>
    </section>
  );
}
