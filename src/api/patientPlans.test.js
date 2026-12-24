import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GENERATE_TIMEOUT_MS,
  addGeneratedRecipe,
  approvePlan,
  copyPlan,
  exportPlan,
  generatePlan,
  generateRecipe,
  getPlan,
  listPlans,
  updatePlan,
} from './patientPlans';
import { ApiError } from './client';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function stubFetch(body, status = 200) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('planes del paciente (T39)', () => {
  it('lista los planes del paciente con GET', async () => {
    const plans = [{ id: 'p-1', patientId: 'pac-1', status: 'draft' }];
    const fetchMock = stubFetch(plans);

    await expect(listPlans('pac-1')).resolves.toEqual(plans);

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/patients\/pac-1\/plans$/);
    expect(options.method).toBe('GET');
  });

  it('trae un plan del paciente con GET', async () => {
    const plan = { id: 'p-1', meals: [], findings: [] };
    const fetchMock = stubFetch(plan);

    await expect(getPlan('pac-1', 'p-1')).resolves.toEqual(plan);

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/patients\/pac-1\/plans\/p-1$/);
  });

  it('genera con POST sin body y espera más que el timeout del backend', async () => {
    const plan = { id: 'p-1', meals: [], findings: [] };
    const fetchMock = stubFetch(plan, 201);
    const timeout = vi.spyOn(AbortSignal, 'timeout');

    await expect(generatePlan('pac-1')).resolves.toEqual(plan);

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/patients\/pac-1\/plans\/generate$/);
    expect(options.method).toBe('POST');
    expect(options.body).toBeUndefined();
    expect(timeout).toHaveBeenCalledWith(GENERATE_TIMEOUT_MS);
    expect(GENERATE_TIMEOUT_MS).toBeGreaterThan(30_000);
  });

  it('propaga el 503 de la IA con su motivo para poder reintentar', async () => {
    stubFetch({
      error: { code: 'IA_UNAVAILABLE', message: 'El servicio de IA no está disponible', details: { reason: 'provider_error' } },
    }, 503);

    await expect(generatePlan('pac-1')).rejects.toMatchObject({
      name: ApiError.name,
      status: 503,
      code: 'IA_UNAVAILABLE',
      message: 'El servicio de IA no está disponible',
      details: { reason: 'provider_error' },
    });
  });
});

describe('edición del borrador (T40)', () => {
  it('reemplaza el borrador con PUT y devuelve el plan revalidado', async () => {
    const saved = { id: 'p-1', meals: [], findings: [] };
    const payload = { introduction: 'Nueva', meals: [] };
    const fetchMock = stubFetch(saved);

    await expect(updatePlan('pac-1', 'p-1', payload)).resolves.toEqual(saved);

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/patients\/pac-1\/plans\/p-1$/);
    expect(options.method).toBe('PUT');
    expect(JSON.parse(options.body)).toEqual(payload);
  });

  it('propaga el 400 con el error en su campo', async () => {
    stubFetch({
      error: { code: 'VALIDATION_ERROR', message: 'Datos inválidos', details: { fields: { meals: 'Opción 1 del almuerzo, ítem 2: el alimento no existe' } } },
    }, 400);

    await expect(updatePlan('pac-1', 'p-1', { meals: [] })).rejects.toMatchObject({
      status: 400,
      fields: { meals: 'Opción 1 del almuerzo, ítem 2: el alimento no existe' },
    });
  });
});

describe('aprobación y plan nuevo a partir de otro (T63)', () => {
  it.each([
    ['sin confirmación, con body vacío', {}, {}],
    ['con la confirmación de RF-45', { confirmMissingClinicalData: true }, { confirmMissingClinicalData: true }],
  ])('aprueba con POST %s', async (_, options, body) => {
    const fetchMock = stubFetch({ id: 'p-1', status: 'approved' });

    await expect(approvePlan('pac-1', 'p-1', options)).resolves.toMatchObject({ status: 'approved' });

    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/patients\/pac-1\/plans\/p-1\/approve$/);
    expect(request.method).toBe('POST');
    expect(JSON.parse(request.body)).toEqual(body);
  });

  it('copia con POST sin body', async () => {
    const fetchMock = stubFetch({ id: 'p-2', status: 'draft', previousPlanId: 'p-1' }, 201);

    await expect(copyPlan('pac-1', 'p-1')).resolves.toMatchObject({ id: 'p-2' });

    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/patients\/pac-1\/plans\/p-1\/copy$/);
    expect(request.method).toBe('POST');
    expect(request.body).toBeUndefined();
  });

  it.each([
    ['attachment; filename=plan-alimentario-x.pdf'],
    ['attachment; filename="plan-alimentario-x.pdf"'],
  ])('exporta con POST y devuelve el archivo con el nombre del backend (T64): %s', async (disposition) => {
    const fetchMock = vi.fn(async () => new Response('%PDF-ficticio', {
      status: 200,
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': disposition },
    }));
    vi.stubGlobal('fetch', fetchMock);
    const options = { includeRecipes: false, includeNutritionist: true, season: 'winter' };

    const { blob, fileName } = await exportPlan('pac-1', 'p-1', options);

    expect(fileName).toBe('plan-alimentario-x.pdf');
    expect(await blob.text()).toBe('%PDF-ficticio');
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/patients\/pac-1\/plans\/p-1\/export$/);
    expect(request.method).toBe('POST');
    expect(JSON.parse(request.body)).toEqual(options);
  });

  it('el error de una exportación llega con su mensaje, aunque se esperaba un archivo', async () => {
    stubFetch({ error: { code: 'PLAN_NOT_APPROVED', message: 'Solo se exporta un plan aprobado.' } }, 409);

    await expect(exportPlan('pac-1', 'p-1', {})).rejects.toMatchObject({ status: 409, code: 'PLAN_NOT_APPROVED', message: 'Solo se exporta un plan aprobado.' });
  });

  it('si la descarga se corta a la mitad, es un error de conexión', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true, status: 200, headers: new Headers(), blob: async () => { throw new TypeError('terminated'); },
    })));

    await expect(exportPlan('pac-1', 'p-1', {})).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });

  it('propaga el 409 de un plan con bloqueos como ApiError', async () => {
    stubFetch({ error: { code: 'PLAN_HAS_BLOCKING_FINDINGS', message: 'El plan tiene un bloqueo.', details: { blockingCount: 1 } } }, 409);

    await expect(approvePlan('pac-1', 'p-1')).rejects.toMatchObject({
      status: 409,
      code: 'PLAN_HAS_BLOCKING_FINDINGS',
      details: { blockingCount: 1 },
    });
  });
});

describe('recetas generadas con IA (T69)', () => {
  it('propone una receta para una comida, con el tope de la generación', async () => {
    const proposal = { generationId: 'g-1', recipe: {}, findings: [] };
    const fetchMock = stubFetch(proposal, 201);
    const timeout = vi.spyOn(AbortSignal, 'timeout');

    await expect(generateRecipe('pac-1', 'p-1', 'lunch')).resolves.toEqual(proposal);

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/patients\/pac-1\/plans\/p-1\/recipes\/generate$/);
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({ mealType: 'lunch' });
    expect(timeout).toHaveBeenCalledWith(GENERATE_TIMEOUT_MS);
  });

  it('guarda la receta editada, y un bloqueo trae sus hallazgos', async () => {
    const findings = [{ type: 'direct_condition', severity: 'blocking', message: 'Bloqueo ficticio' }];
    const fetchMock = stubFetch({ error: { code: 'RECIPE_HAS_BLOCKING_FINDINGS', message: 'Bloqueo', details: { findings } } }, 409);

    await expect(addGeneratedRecipe('pac-1', 'p-1', { generationId: 'g-1', saveToCatalog: true })).rejects.toMatchObject({
      status: 409,
      code: 'RECIPE_HAS_BLOCKING_FINDINGS',
      details: { findings },
    });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/patients\/pac-1\/plans\/p-1\/recipes$/);
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({ generationId: 'g-1', saveToCatalog: true });
  });
});
