import { SetMetadata } from '@nestjs/common';
import { ModuleKey } from '../permissions';

export const MODULE_KEY = 'moduleAccess';
/** Ties routes to a permission module: GET needs "view", everything else needs "manage". */
export const ModuleAccess = (module: ModuleKey) => SetMetadata(MODULE_KEY, module);
