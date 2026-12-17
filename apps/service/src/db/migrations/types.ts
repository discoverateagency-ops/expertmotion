export interface Migration {
  version: number; name: string; sql: string;
  /** The migration rebuilds a table other tables reference (sqlite.org/lang_altertable.html §7): it runs with foreign keys off
   *  (a DROP would otherwise cascade into, or be refused by, the referencing rows) and `foreign_key_check` must be clean before commit. */
  foreignKeysOff?: boolean;
}
