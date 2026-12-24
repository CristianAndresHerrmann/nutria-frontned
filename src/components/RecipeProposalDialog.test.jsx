// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';
import PlanMealFields from './PlanMealFields';
import { addGeneratedRecipe, generateRecipe } from '../api/patientPlans';
import { ApiError } from '../api/client';
import { MAX_OPTIONS } from '../pages/planForm';

vi.mock('../api/patientPlans', () => ({ addGeneratedRecipe: vi.fn(), generateRecipe: vi.fn() }));

const FOOD = { id: 'f1', name: 'Zapallito ficticio', active: true };
const PROPOSAL = {
  generationId: 'gen-1',
  recipe: {
    name: 'Receta ficticia',
    preparation: '1. Hornear.',
    cookingMethod: 'oven',
    timeMinutes: 30,
    mealTypes: ['lunch'],
    ingredients: [{ quantityDescription: '1 unidad', food: FOOD }],
  },
  findings: [{ type: 'pathology_rule', severity: 'warning', message: 'Advertencia ficticia' }],
};

let container;
let root;
let form;
const outerSubmit = vi.fn((event) => event.preventDefault());
const onChange = vi.fn((change) => {
  form = change(form);
});
const originalShow = HTMLDialogElement.prototype.showModal;
const originalClose = HTMLDialogElement.prototype.close;

const dialog = () => document.body.querySelector('dialog');
const button = (scope, text) => [...scope.querySelectorAll('button')].find((el) => el.textContent === text);
const click = (element) => act(async () => element.click());
const submit = () =>
  act(async () => dialog().querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

async function type(element, value) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value').set.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

// Se abre desde el pie de una comida, dentro del formulario del plan, como en la
// pantalla real y con StrictMode.
async function open(optionCount = 1) {
  const options = Array.from({ length: optionCount }, (_, index) => ({
    key: `o${index}`, id: `o${index}`, description: '', items: [],
  }));
  form = { meals: [{ mealType: 'lunch', instructions: '', options }] };
  await act(async () => root.render(
    <StrictMode>
      <form onSubmit={outerSubmit}>
        <PlanMealFields
          meal={form.meals[0]}
          findings={{ byItem: new Map(), byOption: new Map(), byMeal: new Map() }}
          patientId="pac-1"
          planId="plan-1"
          onChange={onChange}
        />
      </form>
    </StrictMode>,
  ));
  await click(button(container, 'Proponer receta con IA'));
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  HTMLDialogElement.prototype.showModal = originalShow;
  HTMLDialogElement.prototype.close = originalClose;
  vi.clearAllMocks();
  generateRecipe.mockReset();
  addGeneratedRecipe.mockReset();
  vi.unstubAllGlobals();
});

describe('proponer una receta con IA (T69)', () => {
  it('genera una sola vez, avisa que es una propuesta de la IA, y al incorporarla editada la suma como opción nueva', async () => {
    generateRecipe.mockResolvedValue(PROPOSAL);
    addGeneratedRecipe.mockResolvedValue({ id: 'r-1', name: 'Receta ficticia', availableInCatalog: false });
    await open();

    expect(generateRecipe).toHaveBeenCalledTimes(1);
    expect(generateRecipe).toHaveBeenCalledWith('pac-1', 'plan-1', 'lunch');
    expect(dialog().textContent).toContain('Propuesta generada con IA');
    expect(dialog().textContent).toContain('Advertencia ficticia');

    await type(dialog().querySelector('[aria-label="Cantidad de Zapallito ficticio"]'), '2 unidades');
    await submit();

    expect(addGeneratedRecipe).toHaveBeenCalledWith('pac-1', 'plan-1', expect.objectContaining({
      generationId: 'gen-1',
      saveToCatalog: false,
      name: 'Receta ficticia',
      cookingMethod: 'oven',
      ingredients: [{ foodId: 'f1', quantityDescription: '2 unidades' }],
    }));
    expect(form.meals[0].options).toHaveLength(2);
    expect(form.meals[0].options[0].items).toEqual([]);
    expect(form.meals[0].options[1].items).toMatchObject([{ type: 'recipe', recipeId: 'r-1', recipe: { name: 'Receta ficticia' } }]);
    expect(dialog()).toBeNull();
    expect(outerSubmit).not.toHaveBeenCalled();
  });

  it('la casilla del catálogo la guarda disponible', async () => {
    generateRecipe.mockResolvedValue(PROPOSAL);
    addGeneratedRecipe.mockResolvedValue({ id: 'r-1', name: 'Receta ficticia', availableInCatalog: true });
    await open();

    const label = [...dialog().querySelectorAll('label')].find((el) => el.textContent.startsWith('Guardar también en mi catálogo'));
    await click(label.querySelector('input'));
    await submit();

    expect(addGeneratedRecipe.mock.calls[0][2].saveToCatalog).toBe(true);
  });

  it('un bloqueo se muestra en el diálogo, que sigue abierto con lo editado', async () => {
    generateRecipe.mockResolvedValue(PROPOSAL);
    addGeneratedRecipe.mockRejectedValue(new ApiError({
      status: 409,
      code: 'RECIPE_HAS_BLOCKING_FINDINGS',
      message: 'La receta tiene ingredientes que el paciente no puede consumir.',
      details: { findings: [{ type: 'direct_condition', severity: 'blocking', message: 'Bloqueo ficticio' }] },
    }));
    await open();
    await type(dialog().querySelector('[aria-label="Cantidad de Zapallito ficticio"]'), '3 unidades');

    await submit();

    expect(dialog().textContent).toContain('Bloqueo ficticio');
    expect(dialog().textContent).not.toContain('Advertencia ficticia');
    expect(dialog().textContent).toContain('La receta tiene ingredientes que el paciente no puede consumir.');
    expect(dialog().querySelector('[aria-label="Cantidad de Zapallito ficticio"]').value).toBe('3 unidades');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('descartar no guarda nada', async () => {
    generateRecipe.mockResolvedValue(PROPOSAL);
    await open();

    await click(button(dialog(), 'Descartar'));

    expect(dialog()).toBeNull();
    expect(addGeneratedRecipe).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('si la IA falla, muestra el error y deja reintentar', async () => {
    generateRecipe.mockRejectedValueOnce(new ApiError({
      status: 503, code: 'IA_UNAVAILABLE', message: 'El servicio de IA no está disponible', details: { reason: 'provider_timeout' },
    }));
    generateRecipe.mockResolvedValueOnce(PROPOSAL);
    await open();

    expect(dialog().querySelector('[role="alert"]').textContent).toBe(
      'La generación tardó demasiado. No se creó ninguna receta. Podés reintentar.',
    );
    await click(button(dialog(), 'Reintentar'));

    expect(dialog().querySelector('[role="alert"]')).toBeNull();
    expect(dialog().textContent).toContain('Propuesta generada con IA');
  });

  it('con el límite de generaciones alcanzado avisa cuándo volver y no ofrece reintentar', async () => {
    generateRecipe.mockRejectedValue(new ApiError({
      status: 429, code: 'GENERATION_RATE_LIMITED', message: 'Límite', details: { retryAfterSeconds: 600 },
    }));
    await open();

    expect(dialog().textContent).toContain('Alcanzaste el límite de generaciones de recetas. Podés volver a generar en 10 minutos.');
    expect(button(dialog(), 'Reintentar')).toBeUndefined();
  });

  it('se ofrece una vez por comida, también si todavía no tiene opciones', async () => {
    generateRecipe.mockResolvedValue(PROPOSAL);
    await open(0);

    expect([...container.querySelectorAll('button')].filter((el) => el.textContent === 'Proponer receta con IA')).toHaveLength(1);
    expect(dialog()).not.toBeNull();
  });

  it('una comida con el máximo de opciones no la ofrece', async () => {
    await open(MAX_OPTIONS);

    expect(button(container, 'Proponer receta con IA').disabled).toBe(true);
    expect(dialog()).toBeNull();
  });
});
