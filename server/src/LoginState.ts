import { compare } from "bcrypt"

export type User = {name: string, pw: string}
export type UserId = number
export type SessionToken = number

export class LoginState {
    private idcount = 0
    private users: {[id: number] : {user: User, sessionToken: number}} = {}

    public constructor(){}

    public addUser(user: User): UserId {
        const id = this.idcount
        this.idcount++
        this.users[id] = {user: user, sessionToken: -1}
        return id
    }
    public async login(id: UserId, pw: string): Promise<SessionToken> {
        const same = await compare(pw, this.users[id].user.pw)
        if(same) {
            const token = Math.random()
            this.users[id].sessionToken = token
            return token
        }
        return -1
    }
    public isLoggedIn(id: UserId, token: SessionToken) : boolean {
        if(token < 0){return false}
        return this.users[id].sessionToken === token
    }
}