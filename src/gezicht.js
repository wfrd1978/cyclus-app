// Openen met Face ID of vingerafdruk. De telefoon bewaart een passkey die na herkenning een vast geheim
// geeft (WebAuthn PRF). Daarmee gaat het tweede slot open. De code blijft altijd werken.
const willekeurig = (aantal) => crypto.getRandomValues(new Uint8Array(aantal));

export async function kanGezicht() {
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function maakPasje() {
  const zout = willekeurig(32);
  const pasje = await navigator.credentials.create({
    publicKey: {
      challenge: willekeurig(32),
      rp: { name: 'Cyclus' },
      user: { id: willekeurig(16), name: 'Cyclus', displayName: 'Cyclus' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
      extensions: { prf: { eval: { first: zout } } },
    },
  });
  const { prf } = pasje.getClientExtensionResults();
  if (!prf?.enabled && !prf?.results) throw new Error('Deze telefoon ondersteunt dit niet.');
  const id = new Uint8Array(pasje.rawId);
  // Sommige telefoons geven het geheim meteen, andere pas bij de eerste keer openen.
  return { id, zout, geheim: prf.results?.first ?? (await geheimVan({ id, zout })) };
}

export async function geheimVan({ id, zout }) {
  const antwoord = await navigator.credentials.get({
    publicKey: {
      challenge: willekeurig(32),
      allowCredentials: [{ type: 'public-key', id }],
      userVerification: 'required',
      extensions: { prf: { eval: { first: zout } } },
    },
  });
  const geheim = antwoord.getClientExtensionResults().prf?.results?.first;
  if (!geheim) throw new Error('Deze telefoon ondersteunt dit niet.');
  return geheim;
}
