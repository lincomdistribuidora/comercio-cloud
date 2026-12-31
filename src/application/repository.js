import { isMirror } from "../infrastructure/mirrorSession.js";
import { mirrorRepository } from "../infrastructure/mirrorRepository.js";
import { isFirebase } from "../infrastructure/firebase";
import { firebaseRepository } from "../infrastructure/firebaseRepository";
import { demoRepository } from "../infrastructure/demoRepository";
import {
  localServerRepository,
  sharedLocal,
} from "../infrastructure/localServerRepository";
/** Porta de dados: troque o adaptador sem acoplar as páginas ao SDK. */
export const repository = isMirror ? mirrorRepository : isFirebase
  ? firebaseRepository
  : sharedLocal
    ? localServerRepository
    : demoRepository;
