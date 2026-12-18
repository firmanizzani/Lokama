export type Business = {
  created_at?: string;
  slug: string;
  name: string;
  city: string;
  description: string;
  public_street_address?: string;
  owner_name?: string;
  owner_phone?: string;
  image_id?: string | null;
  image_url?: string | null;
  supplies_products: boolean;
  accepts_consignment: boolean;
  category?: string;
  public_latitude?: number | null;
  public_longitude?: number | null;
};

export type OwnedBusiness = Business & {
  street_address?: string;
  owner_phone_visibility: 'public' | 'partners';
  id: string;
  version: number;
  visibility: 'private' | 'public';
  payment_bank_name?: string;
  payment_account_number?: string;
  payment_account_holder?: string;
  qris_merchant_id?: string;
};
export type Account = {
  id: string;
  email: string;
  role: 'business_manager' | 'capital_partner' | 'admin';
  status: string;
  business: OwnedBusiness | null;
};
export type Product = {
  created_at?: string;
  id: string;
  name: string;
  sku?: string;
  unit: string;
  category: string;
  price_amount?: number;
  public_price?: number;
  visibility?: 'private' | 'public';
  archived?: boolean;
  version?: number;
  business_name?: string;
  business_slug?: string;
  image_id?: string | null;
  image_url?: string | null;
};

type Envelope<T> = { data: T; meta: { request_id: string; next_cursor?: string } };
type ApiOptions = {
  method?: string;
  body?: unknown;
  token?: string;
  key?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
};
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function apiURL(path: string) {
  return (import.meta.env.VITE_API_BASE_URL || '/api/v1') + path;
}

type AuthRefreshHandler = () => Promise<string | null>;
let authRefreshHandler: AuthRefreshHandler | null = null;
let inFlightRefresh: Promise<string | null> | null = null;

export function registerAuthRefreshHandler(handler: AuthRefreshHandler | null) {
  authRefreshHandler = handler;
}

function refreshAccessToken(): Promise<string | null> {
  if (!authRefreshHandler) return Promise.resolve(null);
  if (!inFlightRefresh) {
    inFlightRefresh = authRefreshHandler().finally(() => {
      inFlightRefresh = null;
    });
  }
  return inFlightRefresh;
}

export async function api<T>(
  path: string,
  { method = 'GET', body, token, key, signal, timeoutMs }: ApiOptions = {},
) {
  const raw = body instanceof FormData || body instanceof Blob;
  const resolvedTimeout =
    timeoutMs ?? (method === 'GET' ? 8_000 : path.startsWith('/ai/') ? 18_000 : undefined);
  const deadline = resolvedTimeout ? AbortSignal.timeout(resolvedTimeout) : undefined;
  const requestSignal =
    deadline && signal ? AbortSignal.any([signal, deadline]) : (deadline ?? signal);

  async function runFetch(bearerToken?: string) {
    const reqHeaders = new Headers({ Accept: 'application/json' });
    if (bearerToken) reqHeaders.set('Authorization', 'Bearer ' + bearerToken);
    if (key) reqHeaders.set('Idempotency-Key', key);
    if (body !== undefined && !raw) reqHeaders.set('Content-Type', 'application/json');
    const res = await fetch(apiURL(path), {
      method,
      body: body === undefined || raw ? (body as BodyInit | undefined) : JSON.stringify(body),
      headers: reqHeaders,
      signal: requestSignal,
    });
    const parsed = await res.json().catch((error) => {
      if (requestSignal?.aborted) throw error;
      return null;
    });
    return { res, parsed };
  }

  let response: Response;
  let payload;
  try {
    ({ res: response, parsed: payload } = await runFetch(token));
    if (response.status === 401 && token) {
      const freshToken = await refreshAccessToken();
      if (freshToken && freshToken !== token) {
        ({ res: response, parsed: payload } = await runFetch(freshToken));
      }
    }
  } catch (error) {
    if (signal?.aborted) throw error;
    if (deadline?.aborted) throw new ApiError(504, 'Respons Lokama terlalu lama. Coba lagi.');
    throw new ApiError(503, 'Koneksi ke Lokama terputus. Coba lagi.');
  }
  if (!response.ok || !payload) {
    throw new ApiError(
      response.status,
      payload?.error?.message || 'Layanan sedang tidak tersedia. Coba lagi.',
    );
  }
  return payload as Envelope<T>;
}

export const money = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});
