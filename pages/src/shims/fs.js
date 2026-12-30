// I file vivono in memoria, finché la demo è aperta
const files = new Map();

export const existsSync = (path) => files.has(path);

export const readFileSync = (path) => files.get(path);

export const writeFileSync = (path, content) => { files.set(path, content); };

export const copyFileSync = (from, to) => { files.set(to, files.get(from)); };

export const unlinkSync = (path) => { files.delete(path); };

export const rmSync = unlinkSync;

export const renameSync = (from, to) => { copyFileSync(from, to); unlinkSync(from); };

// Solo il registro degli eventi aggiunge testo ai file: resta nella console
export const appendFileSync = () => {};

export default { existsSync, readFileSync, writeFileSync, copyFileSync, unlinkSync, rmSync, renameSync, appendFileSync };
