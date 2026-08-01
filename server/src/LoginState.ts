import { compare } from "bcrypt"
import { randomBytes } from "crypto";
export type UserName = string
export type SessionToken = string

export class LoginState {
    private users: { [name: string]: { pw: string, sessionToken: SessionToken | null } } = {};
    private tokenToId: { [token: string]: UserName } = {};

    public addUser(name: string, pw: string): boolean {
        if (name in this.users) { return false }
        this.users[name] = { pw: pw, sessionToken: null }
        return true
    }

    public UserNames(): string[] {
        return Object.keys(this.users).toSorted()
    }

    public async login(name: UserName, pw: string): Promise<SessionToken | null> {
        if(!(name in this.users)) { return null }
        const same = await compare(pw, this.users[name].pw)
        if (!same) return null

        const oldToken = this.users[name].sessionToken
        if (oldToken) delete this.tokenToId[oldToken] // kill the previous session

        const token = randomBytes(32).toString("hex")
        this.users[name].sessionToken = token
        this.tokenToId[token] = name
        return token
    }

    public logout(name: UserName) {
        if(name in this.users){
            if(this.users[name].sessionToken !== null) {
                delete this.tokenToId[this.users[name].sessionToken]
            }
        }
    }

    public getUserFromToken(token: SessionToken): UserName | null {
        return token in this.tokenToId ? this.tokenToId[token] : null;
    }
}