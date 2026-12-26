import { useState } from 'react';
import { inputClass } from './FormField';

function EyeIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a20.3 20.3 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a20.32 20.32 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <path d="M1 1l22 22" />
    </svg>
  );
}

// Contraseña con el botón para verla mientras se escribe. Las props van al input.
function PasswordInput(props) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="relative flex items-center">
      <input {...props} type={isVisible ? 'text' : 'password'} className={`${inputClass} pr-11`} />
      <button
        type="button"
        className="absolute right-0 flex size-10.5 items-center justify-center text-muted hover:text-ink"
        onClick={() => setIsVisible((value) => !value)}
        aria-label={isVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        aria-pressed={isVisible}
      >
        {isVisible ? <EyeIcon /> : <EyeOffIcon />}
      </button>
    </div>
  );
}

export default PasswordInput;
