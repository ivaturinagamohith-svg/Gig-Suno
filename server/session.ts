export type AccountRole = 'worker' | 'owner';

export interface SessionIdentity {
  id: string;
  role: AccountRole;
}

declare module 'express-session' {
  interface SessionData {
    identity?: SessionIdentity;
  }
}
