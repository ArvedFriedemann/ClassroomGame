import { randomBytes } from "crypto";
import { hash, compare } from "bcrypt"
import { encrypt } from "./PWEncrypt";

export type Role = "student" | "teacher"

export type UserName = string
export type SessionToken = string

export class LoginState {
    private users: { [name: string]: { pw: string | null, role: Role, sessionToken: SessionToken | null, banned: boolean } } = {};
    private tokenToId: { [token: string]: UserName } = {};

    public async addUser(name: string, pw: string | null = null, role: Role = "student", banned = false): Promise<boolean> {
        if (name in this.users) return false
        this.users[name] = { pw: pw === null ? null : await encrypt(pw), role, sessionToken: null, banned }
        return true
    }

    public async setPassword(name: UserName, pw: string): Promise<boolean> {
        if (!(name in this.users) || pw === "") return false
        this.users[name].pw = await encrypt(pw)
        return true
    }

    public clearPassword(name: UserName): boolean {
        if (!(name in this.users)) return false
        this.users[name].pw = null
        this.logout(name)
        return true
    }

    public needsPassword(name: UserName): boolean {
        return this.users[name]?.pw === null
    }

    public ban(name: UserName): boolean {
        if (!(name in this.users)) return false
        this.logout(name)
        this.users[name].banned = true
        return true
    }

    public unban(name: UserName): boolean {
        if (!(name in this.users)) return false
        this.users[name].banned = false
        return true
    }

    public isBanned(name: UserName): boolean {
        if (!(name in this.users)) return false
        return this.users[name].banned
    }

    public async login(name: UserName, pw: string): Promise<SessionToken | null> {
        const u = this.users[name]
        if (!u) return null
        if (u.banned) return null
        if (u.pw !== null && !(await compare(pw, u.pw))) return null

        const oldToken = this.users[name].sessionToken
        if (oldToken) delete this.tokenToId[oldToken] // kill the previous session

        const token = randomBytes(32).toString("hex")
        this.users[name].sessionToken = token
        this.tokenToId[token] = name
        return token
    }

    public roleOf(name: UserName): Role | null {
        return name in this.users ? this.users[name].role : null
    }

    public UserNames(role?: Role): string[] {
        return Object.keys(this.users)
            .filter(n => role === undefined || this.users[n].role === role)
            .toSorted()
    }

    public UserNamesAndBannedState(role?: Role): { name: string, isBanned: boolean }[] {
        return this.UserNames(role).map(name => { return { name, isBanned: this.users[name].banned } })
    }


    public logout(name: UserName) {
        const u = this.users[name]
        if (!u || u.sessionToken === null) return
        delete this.tokenToId[u.sessionToken]
        u.sessionToken = null
    }

    public getUserFromToken(token: SessionToken): UserName | null {
        return token in this.tokenToId ? this.tokenToId[token] : null;
    }
}