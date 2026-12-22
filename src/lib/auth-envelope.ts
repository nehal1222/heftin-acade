import type {
  AuthAccess,
  AuthEnvelope,
  AuthLoginPayload,
  AuthOrganization,
  AuthRightGroup,
  AuthRole,
  AuthScope,
  AuthSessionData,
  AuthSubject,
  AuthTokenResponse,
  AuthUser,
  LogoutRequest,
  MfaLoginChallengeData,
} from '@/types/auth'

type LooseRecord = Record<string, unknown>;

function isRecord(value: unknown): value is LooseRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      if (typeof entry === "string") return entry;
      if (isRecord(entry) && typeof entry.code === "string") return entry.code;
      return "";
    })
    .filter((code): code is string => code.length > 0);
}

function asRightGroups(value: unknown): AuthRightGroup[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is AuthRightGroup => isRecord(item));
}

function flattenGroupCodes(groups: AuthRightGroup[]): string[] {
  const codes = new Set<string>()
  for (const group of groups) {
    if (Array.isArray(group.rights)) {
      for (const right of group.rights) {
        if (right && typeof right.code === "string" && right.code.length > 0) {
          codes.add(right.code)
        }
      }
    }
  }
  return [...codes]
}

export function extractRightCodes(value: unknown): string[] {
  const directCodes = asStringArray(value)
  if (directCodes.length > 0) return [...new Set(directCodes)]
  return flattenGroupCodes(asRightGroups(value))
}

function normalizeOrganization(value: unknown): AuthOrganization | null {
  if (!isRecord(value)) return null;
  const id = typeof value.id === "string" ? value.id : "";
  const name = typeof value.name === "string" ? value.name : id;
  const displayName =
    typeof value.display_name === "string" ? value.display_name : name;
  return {
    id,
    name,
    display_name: displayName,
    ...(typeof value.slug === 'string' ? { slug: value.slug } : {}),
    ...(typeof value.status === 'string' ? { status: value.status } : {}),
  };
}

function normalizeAccess(value: unknown): AuthAccess {
  if (!isRecord(value)) {
    return {
      heftin_admin: false,
      org_admin: false,
      student: false,
      user: false,
    }
  }
  return {
    heftin_admin: Boolean(value.heftin_admin),
    org_admin: Boolean(value.org_admin),
    student: Boolean(value.student),
    user: typeof value.user === 'boolean' ? value.user : true,
  };
}

function normalizeRole(value: unknown): AuthRole | null {
  if (!isRecord(value)) return null;
  const id = typeof value.id === "string" ? value.id : "";
  const name = typeof value.name === "string" ? value.name : id;
  const displayName =
    typeof value.display_name === "string" ? value.display_name : name;
  return {
    id,
    name,
    display_name: displayName,
    ...(typeof value.description === 'string' || value.description === null
      ? { description: value.description }
      : {}),
    ...(typeof value.audience === 'string' || value.audience === null
      ? { audience: value.audience }
      : {}),
  };
}

function normalizeScopes(value: unknown): AuthScope[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is AuthScope => isRecord(item) && typeof item.type === "string"
  );
}

function normalizeSubjects(value: unknown): AuthSubject[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is AuthSubject =>
      isRecord(item) &&
      typeof item.code === "string" &&
      typeof item.display_name === "string"
  );
}

export function normalizeSessionUser(
  raw: unknown,
  fallback?: Partial<AuthUser>
): AuthUser {
  const root = isRecord(raw) ? raw : {};
  const source = isRecord(root.data) ? root.data : root;
  const rawUser = isRecord(source.user) ? source.user : source;

  if (typeof rawUser.id !== 'string' || !rawUser.id.trim()) {
    throw new Error('Unexpected sign-in response')
  }

  const org =
    normalizeOrganization(rawUser.organization) ??
    normalizeOrganization(rawUser.current_organization) ??
    normalizeOrganization(source.organization) ??
    fallback?.organization ??
    null;

  const rightGroups = asRightGroups(source.rights);
  const rawRightsCodes = extractRightCodes(source.rights)
  const groupCodes = flattenGroupCodes(rightGroups);
  const fallbackCodes = asStringArray(fallback?.rights);
  const flattenedRights: string[] =
    rawRightsCodes.length > 0
      ? rawRightsCodes
      : groupCodes.length > 0
        ? groupCodes
        : fallbackCodes;

  const roleObj =
    normalizeRole(source.role) ?? normalizeRole(rawUser.role) ?? fallback?.role ?? null;

  const access = normalizeAccess(source.access ?? rawUser.access ?? fallback?.access);

  const displayName =
    typeof rawUser.display_name === "string"
      ? rawUser.display_name
      : typeof rawUser.full_name === "string"
        ? rawUser.full_name
        : fallback?.display_name ?? fallback?.full_name ?? "";

  return {
    id:
      typeof rawUser.id === "string"
        ? rawUser.id
        : fallback?.id ?? "",
    employee_id:
      typeof rawUser.employee_id === "string"
        ? rawUser.employee_id
        : fallback?.employee_id ?? null,
    display_name: displayName,
    full_name: displayName,
    email:
      typeof rawUser.email === "string" ? rawUser.email : fallback?.email ?? "",
    mobile:
      typeof rawUser.mobile === "string"
        ? rawUser.mobile
        : fallback?.mobile ?? null,
    status: typeof rawUser.status === "string" ? rawUser.status : "",
    must_change_password: Boolean(
      rawUser.must_change_password ?? fallback?.must_change_password,
    ),
    password_change_due_at:
      typeof rawUser.password_change_due_at === "string"
        ? rawUser.password_change_due_at
        : fallback?.password_change_due_at ?? null,
    organization: org,
    current_organization: org,
    role: roleObj,
    roles: roleObj?.name ? [roleObj.name] : [],
    scopes: normalizeScopes(source.scopes ?? rawUser.scopes ?? fallback?.scopes),
    subjects: normalizeSubjects(
      source.subjects ?? rawUser.subjects ?? fallback?.subjects,
    ),
    access,
    rights: flattenedRights,
    profile:
      isRecord(rawUser.profile)
        ? (rawUser.profile as unknown as AuthUser['profile'])
        : fallback?.profile ?? null,
  };
}

export function normalizeAuthSessionData(
  raw: unknown,
  fallback?: Partial<AuthSessionData>
): AuthSessionData {
  const root = isRecord(raw) ? raw : {};
  const source = isRecord(root.data) ? root.data : root;
  const user = normalizeSessionUser(raw, fallback?.user);

  const role =
    normalizeRole(source.role) ??
    normalizeRole(isRecord(source.user) ? source.user.role : null) ??
    fallback?.role ??
    null;

  const scopes =
    normalizeScopes(source.scopes).length > 0
      ? normalizeScopes(source.scopes)
      : normalizeScopes(fallback?.scopes);

  const subjects =
    normalizeSubjects(source.subjects).length > 0
      ? normalizeSubjects(source.subjects)
      : normalizeSubjects(fallback?.subjects);

  const access = normalizeAccess(source.access ?? fallback?.access ?? user.access);

  const rights =
    asRightGroups(source.rights).length > 0
      ? asRightGroups(source.rights)
      : asRightGroups(fallback?.rights);

  return {
    user,
    role,
    scopes,
    subjects,
    access,
    rights,
  };
}

export function normalizeAuthTokenResponse(
  raw: unknown,
  fallback?: Partial<AuthTokenResponse>
): AuthTokenResponse {
  const root = isRecord(raw) ? raw : {};
  const nestedData = isRecord(root.data) ? root.data : {};
  const tokenObj = isRecord(nestedData.token)
    ? nestedData.token
    : isRecord(root.token)
      ? root.token
      : isRecord(nestedData.access_token)
        ? {}
        : typeof nestedData.access_token === "string"
          ? nestedData
          : root;

  const accessToken =
    typeof tokenObj.access_token === "string"
      ? tokenObj.access_token
      : fallback?.access_token ?? "";

  if (!accessToken) throw new Error('Unexpected sign-in response')

  const refreshToken =
    typeof tokenObj.refresh_token === "string"
      ? tokenObj.refresh_token
      : fallback?.refresh_token ?? "";

  const tokenType =
    typeof tokenObj.token_type === "string"
      ? tokenObj.token_type
      : fallback?.token_type ?? "Bearer";

  const expiresIn: number =
    typeof tokenObj.expires_in === "number" && Number.isFinite(tokenObj.expires_in)
      ? tokenObj.expires_in
      : typeof fallback?.expires_in === "number" && Number.isFinite(fallback.expires_in)
        ? fallback.expires_in
        : 0;

  if (!expiresIn) throw new Error('Unexpected sign-in response')

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: tokenType,
    expires_in: expiresIn,
  };
}

export const normalizeTokenPair = normalizeAuthTokenResponse;

export function normalizeLoginEnvelope(
  raw: unknown,
  fallback?: Partial<AuthSessionData>
): AuthEnvelope<AuthLoginPayload> {
  const root = isRecord(raw) ? raw : {};
  const sessionData = normalizeAuthSessionData(raw, fallback);
  const token = normalizeAuthTokenResponse(raw);

  if (typeof root.success !== 'boolean' || root.success === false) {
    throw new Error('Unexpected sign-in response')
  }

  return {
    success: root.success,
    message: typeof root.message === "string" ? root.message : "OK",
    data: {
      ...sessionData,
      token,
    },
  };
}

export function parseMfaLoginResponse(raw: unknown): MfaLoginChallengeData | null {
  const root = isRecord(raw) ? raw : {};
  if (root.success === false) return null;
  const source = isRecord(root.data) ? root.data : root;
  if (source.mfa_required !== true) return null;

  return {
    mfa_required: true,
    mfa_challenge: typeof source.mfa_challenge === 'string' ? source.mfa_challenge : null,
    mfa_enrolment_required: Boolean(source.mfa_enrolment_required),
    enrolment_token: typeof source.enrolment_token === 'string' ? source.enrolment_token : null,
    message: typeof root.message === 'string' ? root.message : undefined,
  };
}

export function normalizeLoginDataOrEnvelope(
  raw: unknown,
  fallback?: Partial<AuthSessionData>
): AuthLoginPayload {
  const root = isRecord(raw) ? raw : {};
  if (typeof root.success === 'boolean') {
    return normalizeLoginEnvelope(root, fallback).data;
  }
  return normalizeLoginEnvelope(
    {
      success: true,
      message: 'OK',
      data: raw,
    },
    fallback,
  ).data;
}

export function buildLogoutPayload(refreshToken: string): LogoutRequest {
  return { refresh_token: refreshToken };
}
