import { registerPlugin } from '@capacitor/core'

export interface FtpCreds {
  host: string
  port: number
  user: string
  password: string
}

export interface FtpEntry {
  name: string
  isDirectory: boolean
  size: number
}

export interface FtpPlugin {
  probe(options: FtpCreds): Promise<{ ok: boolean }>
  list(options: FtpCreds & { path: string }): Promise<{ entries: FtpEntry[] }>
}

export const Ftp = registerPlugin<FtpPlugin>('Ftp')
