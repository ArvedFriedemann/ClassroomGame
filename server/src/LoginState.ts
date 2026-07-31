import { compare } from "bcrypt"
import { randomBytes } from "crypto";

export type User = { name: string, pw: string }
export type UserId = number
export type SessionToken = string

export class LoginState {
    private idcount = 0;
    private users: { [id: number]: { user: User; sessionToken: SessionToken | null } } = {};
    private tokenToId: { [token: string]: UserId } = {};

    public addUser(user: User): UserId {
        const id = this.idcount++;
        this.users[id] = { user, sessionToken: null };
        return id;
    }

    public findUserByName(name: string): UserId | null {
        const entry = Object.entries(this.users).find(([, u]) => u.user.name === name);
        return entry ? Number(entry[0]) : null;
    }

    public async login(id: UserId, pw: string): Promise<SessionToken | null> {
        const same = await compare(pw, this.users[id].user.pw);
        if (!same) return null;

        const oldToken = this.users[id].sessionToken;
        if (oldToken) delete this.tokenToId[oldToken]; // kill the previous session

        const token = randomBytes(32).toString("hex");
        this.users[id].sessionToken = token;
        this.tokenToId[token] = id;
        return token;
    }

    public getIdFromToken(token: SessionToken): UserId | null {
        return token in this.tokenToId ? this.tokenToId[token] : null;
    }
}