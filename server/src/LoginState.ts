import { randomBytes } from "crypto";
import { hash, compare } from "bcrypt"
import { encrypt } from "./PWEncrypt";

export type Role = "student" | "teacher"

export type UserName = string
export type SessionToken = string

export class LoginState {
    private users: { [name: string]: { pw: string, role: Role, sessionToken: SessionToken | null } } = {};
    private tokenToId: { [token: string]: UserName } = {};

    public async addUser(name: string, pw: string, role: Role = "student"): Promise<boolean> {
        if (name in this.users) return false
        this.users[name] = { pw: await encrypt(pw), role, sessionToken: null }
        return true
    }

    public async setPassword(name: UserName, pw: string): Promise<boolean> {
        if (!(name in this.users)) return false
        this.users[name].pw = await encrypt(pw)
        this.logout(name)          // old session dies with the old password
        return true
    }

    public async login(name: UserName, pw: string): Promise<SessionToken | null> {
        if (!(name in this.users)) { return null }
        const same = await compare(pw, this.users[name].pw)
        if (!same) return null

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