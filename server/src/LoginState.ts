import { randomBytes } from "crypto";
import { hash, compare } from "bcryptjs"
import { encrypt } from "./PWEncrypt";
import type { Role } from "../../shared/GameClasses/Roles";

export type UserName = string
export type SessionToken = string

type UserRecord = { pw: string | null, role: Role, banned: boolean }

export class LoginState {
    private users: { [name: string]: { pw: string | null, role: Role, sessionToken: SessionToken | null, banned: boolean } } = {};
    private tokenToId: { [token: string]: UserName } = {};

    constructor(private onChange: () => void = () => {}) {}

    public async addUser(name: string, pw: string | null = null, role: Role = "student", banned = false): Promise<boolean> {
        if (name in this.users) {
            console.log("Warning: User "+name+" already exists!")
            return false
        }
        this.users[name] = { pw: pw === null ? null : await encrypt(pw), role, sessionToken: null, banned }
        this.onChange()
        return true
    }

    public async setPassword(name: UserName, pw: string): Promise<boolean> {
        if (!(name in this.users) || pw === "") return false
        this.users[name].pw = await encrypt(pw)
        this.onChange()
        return true
    }

    public clearPassword(name: UserName): boolean {
        if (!(name in this.users)) return false
        this.users[name].pw = null
        this.logout(name)
        this.onChange()
        return true
    }

    public needsPassword(name: UserName): boolean {
        return this.users[name]?.pw === null
    }

    public ban(name: UserName): boolean {
        if (!(name in this.users)) return false
        this.logout(name)
        this.users[name].banned = true
        this.onChange()
        return true
    }

    public unban(name: UserName): boolean {
        if (!(name in this.users)) return false
        this.users[name].banned = false
        this.onChange()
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

    public toJSON(): { [name: string]: UserRecord } {
        return Object.fromEntries(
            Object.entries(this.users).map(([n, u]) => [n, { pw: u.pw, role: u.role, banned: u.banned }])
        )
    }

    public loadJSON(data: { [name: string]: UserRecord }): void {
        this.users = {}
        this.tokenToId = {}
        for (const [n, u] of Object.entries(data)) {
            this.users[n] = { pw: u.pw, role: u.role, sessionToken: null, banned: u.banned }
        }
    }
}