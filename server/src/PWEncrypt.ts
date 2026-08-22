import { hash } from "bcryptjs"

export async function encrypt(pw: string): Promise<string> {
    const saltRounds = 12;
    return hash(pw, saltRounds);
}