import type { AccessLevel, Role } from './types';

/** Roles and access levels as shown on screen: "Owner", "Team". */
export const roleName = (value: Role | AccessLevel) => value[0].toUpperCase() + value.slice(1);
