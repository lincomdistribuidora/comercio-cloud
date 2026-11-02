import { isFirebase } from "../infrastructure/firebase";
import { firebaseRepository } from "../infrastructure/firebaseRepository";
import { demoRepository } from "../infrastructure/demoRepository";
/** Porta de dados: troque o adaptador sem acoplar as páginas ao SDK. */
export const repository = isFirebase ? firebaseRepository : demoRepository;
