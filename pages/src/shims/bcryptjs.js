// Le password sono di esempio e restano in memoria: un hash vero rallenterebbe solo l'apertura
export const hashSync = (password) => 'demo:' + password;

export const compareSync = (password, hash) => hash === hashSync(password);

export default { hashSync, compareSync };
