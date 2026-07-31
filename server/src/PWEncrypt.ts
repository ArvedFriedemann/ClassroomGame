import { hash } from "bcrypt"

export async function encrypt(pw: string): Promise<string> {
    const saltRounds = 12;
    return hash(pw, saltRounds);
}