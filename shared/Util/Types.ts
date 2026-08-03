export type Disjunction<A,B> = 
    {type: 'left' , content: A} | 
    {type: 'right', content: B}

export type Product<A,B> = { fst: A, snd: B}

// index set: a union of literal keys. Family: a record over it.
type Pi<F>    = { [K in keyof F]: F[K] };
type Sigma<F> = { [K in keyof F]: { type: K; content: F[K] } }[keyof F];