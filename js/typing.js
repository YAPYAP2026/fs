// Saisie au clavier d'une suite de figures, ex. « A214 » = A, 21, 4.
// Les lettres sont validées tout de suite. Un chiffre qui peut encore se prolonger (« 1 » → 10 à 19,
// « 2 » → 20 à 22) reste en attente ; un espace (ou Entrée) valide la figure en attente :
// « 1 2 » = les figures 1 puis 2, alors que « 12 » = la figure 12.
// Renvoie les figures validées et ce qui reste en attente (à garder dans le champ).
export function readFigures(text, ids) {
  const added = [];
  let pending = "";
  const extendable = (p) => [...ids].some((id) => id.length > p.length && id.startsWith(p));
  const usable = (p) => ids.has(p) || extendable(p);
  const flush = () => {
    if (ids.has(pending)) added.push(pending);
    pending = "";
  };

  for (const raw of text) {
    const c = raw.toUpperCase();
    if (c >= "0" && c <= "9") {
      if (pending && !usable(pending + c)) flush();
      pending = usable(pending + c) ? pending + c : "";
      if (ids.has(pending) && !extendable(pending)) flush();
    } else {
      flush();
      if (ids.has(c)) added.push(c); // une lettre ; tout autre caractère (espace, virgule…) ne fait que valider
    }
  }
  return { added, rest: pending };
}
