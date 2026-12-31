/** https://www.rfc-editor.org/rfc/rfc9224 */
export interface RdapBootstrap {
  services: [topLevelDomains: string[], urls: string[]][];
}

/** https://www.rfc-editor.org/rfc/rfc9083 */
export interface RdapDomain {
  events?: { eventAction: string; eventDate: string }[];
}
