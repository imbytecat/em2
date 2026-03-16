export interface EM2Session {
  baseUrl: string;
  cookies: Map<string, string>;
  loggedIn: boolean;
  username?: string;
}

export interface LoginResult {
  success: boolean;
  message: string;
  session?: EM2Session;
}

export interface CaptchaResult {
  imageBase64: string;
  mimeType: string;
  session: EM2Session;
}

export interface PersistedSession {
  baseUrl: string;
  cookies: Record<string, string>;
  username?: string;
  savedAt: number;
}

export interface ChaojiyingResult {
  err_no: number;
  err_str: string;
  pic_id: string;
  pic_str: string;
  md5: string;
}
