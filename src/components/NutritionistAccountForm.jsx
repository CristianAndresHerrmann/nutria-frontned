import { useEffect, useRef, useState } from 'react';
import { useFormErrors } from '../hooks/useFormErrors';
import FormError from './FormError';
import FormField, { inputClass } from './FormField';
import PasswordInput from './PasswordInput';
import Button from './Button';

const FORM_GRID = 'grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-3';
const EMPTY_FORM = { name: '', email: '', password: '' };

// Alta de una cuenta de nutricionista, inline en el panel. `onSubmit(payload)`
// guarda; si falla con un ApiError, los errores se muestran en su campo (un
// email repetido llega en `fields.email`).
function NutritionistAccountForm({ onSubmit, onCancel }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { fieldErrors, formError, reset, clearField, showError } = useFormErrors();
  const nameRef = useRef(null);

  useEffect(() => nameRef.current.focus(), []);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    clearField(field);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    reset();
    setIsSubmitting(true);

    try {
      await onSubmit(form);
    } catch (err) {
      showError(err);
      setIsSubmitting(false);
    }
  }

  return (
    <form className="flex min-w-0 flex-col gap-5 rounded-xl border border-line bg-surface p-5" onSubmit={handleSubmit} noValidate>
      <div>
        <h2 className="text-sm font-semibold text-ink">Nueva cuenta de nutricionista</h2>
        <p className="mt-1 text-body-sm text-muted">
          Cuenta activa desde su creación. Compartí la contraseña por un canal privado.
        </p>
      </div>

      <div className={FORM_GRID}>
        <FormField label="Nombre" required error={fieldErrors.name}>
          <input
            ref={nameRef}
            className={inputClass}
            value={form.name}
            onChange={(event) => updateField('name', event.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            autoComplete="off"
            required
          />
        </FormField>

        <FormField label="Correo electrónico" required error={fieldErrors.email}>
          <input
            type="email"
            className={inputClass}
            value={form.email}
            onChange={(event) => updateField('email', event.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            autoComplete="off"
            required
          />
        </FormField>

        <FormField label="Contraseña inicial" required error={fieldErrors.password}>
          <PasswordInput
            value={form.password}
            onChange={(event) => updateField('password', event.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            autoComplete="new-password"
            placeholder="Al menos 8 caracteres"
            required
          />
        </FormField>
      </div>

      <FormError message={formError} />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-end xl:flex-nowrap">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creando...' : 'Crear cuenta'}
        </Button>
      </div>
    </form>
  );
}

export default NutritionistAccountForm;
