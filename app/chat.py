#!/usr/bin/env python3
"""Lit le chat public d'un live TikTok avec le pseudo seul (ni mot de passe, ni clé) et écrit une ligne JSON par événement."""
import asyncio, collections, json, logging, re, sys


def dire(**d):
    print(json.dumps(d, ensure_ascii=False), flush=True)


def prendre(o, *noms, defaut=None):
    for n in noms:
        try:
            v = getattr(o, n)
        except Exception:
            continue
        if v not in (None, ''):
            return v
    return defaut


def nombre(v, defaut=1):
    try:
        return max(1, int(v))
    except (TypeError, ValueError):
        return defaut


class Traducteur:
    """Message TikTok -> événement du jeu (mêmes formes que src/vrai-chat.js)."""

    def __init__(self):
        self.series, self.suivis, self.vus = collections.OrderedDict(), set(), collections.OrderedDict()

    def deja_vu(self, e):  # après une reconnexion, TikTok peut renvoyer les mêmes messages
        i = prendre(prendre(e, 'common'), 'msg_id', 'message_id')
        if not i:
            return False
        if i in self.vus:
            return True
        self.vus[i] = 1
        if len(self.vus) > 3000:
            self.vus.popitem(last=False)
        return False

    def lire(self, genre, e):
        if self.deja_vu(e):
            return None
        u = prendre(e, 'user', 'from_user')
        ident = str(prendre(u, 'unique_id', 'display_id', 'username', 'id', 'nickname', 'nick_name', defaut=''))
        nom = str(prendre(u, 'nickname', 'nick_name', 'unique_id', 'display_id', 'username', defaut='')).strip() or 'Quelqu’un'
        if genre == 'chat':
            t = str(prendre(e, 'comment', 'content', defaut=''))
            return {'type': 'chat', 'nom': nom, 'texte': t[:300]} if t else None
        if genre == 'like':
            return {'type': 'like', 'nom': nom, 'nombre': nombre(prendre(e, 'count'))}
        if genre == 'abonne':
            if ident in self.suivis:
                return None
            self.suivis.add(ident)
            return {'type': 'abonne', 'nom': nom}
        if genre == 'partage':
            return {'type': 'partage', 'nom': nom}
        if genre == 'cadeau':  # une série de roses arrive en 1, 2, 3… puis la fin : on ne compte que les nouvelles
            g = prendre(e, 'gift', 'm_gift')
            total, n = nombre(prendre(e, 'repeat_count')), 0
            serie = (ident, prendre(e, 'gift_id'), prendre(e, 'group_id'))
            if prendre(g, 'type', 'gift_type') == 1:
                deja = self.series.get(serie, 0)
                n = total - deja
                self.series[serie] = max(total, deja)
                if len(self.series) > 500:
                    self.series.popitem(last=False)
            else:
                n = total
            return {'type': 'cadeau', 'nom': nom, 'pieces': nombre(prendre(g, 'diamond_count')), 'nombre': n,
                    'cadeau': str(prendre(g, 'name', 'gift_name', defaut=''))} if n > 0 else None
        return None


async def suivre(pseudo):
    from TikTokLive.client import errors as E
    from TikTokLive.client.client import TikTokLiveClient
    from TikTokLive.events import CommentEvent, ConnectEvent, FollowEvent, GiftEvent, LikeEvent, LiveEndEvent, ShareEvent
    tr, rates = Traducteur(), 0
    genres = {CommentEvent: 'chat', LikeEvent: 'like', FollowEvent: 'abonne', ShareEvent: 'partage', GiftEvent: 'cadeau'}
    dire(etat='attente', phrase='Connexion à TikTok…')
    while True:
        c, relie = TikTokLiveClient(unique_id=pseudo), False
        c.logger.setLevel(logging.CRITICAL)

        def brancher(cl, genre):
            async def recu(e):
                try:
                    r = tr.lire(genre, e)
                except Exception:
                    r = None
                if r:
                    dire(e=r)
            c.on(cl)(recu)

        for cl, genre in genres.items():
            brancher(cl, genre)

        async def ok(_):
            nonlocal relie, rates
            relie, rates = True, 0
            dire(etat='direct', phrase='Chat connecté : @' + pseudo)

        async def fin(_):
            dire(etat='attente', phrase='Live terminé')

        c.on(ConnectEvent)(ok)
        c.on(LiveEndEvent)(fin)
        try:
            tache = await asyncio.wait_for(c.start(process_connect_events=False), 40)
            await tache
            etat, phrase, pause = 'attente', 'Chat coupé, je me reconnecte…', 5
        except E.UserOfflineError:
            etat, phrase, pause = 'attente', 'En attente de ton live…', 12
        except E.UserNotFoundError:
            etat, phrase, pause = 'inconnu', 'TikTok ne trouve pas de live pour @' + pseudo + '. Vérifie le pseudo.', 20
        except E.AgeRestrictedError:
            etat, phrase, pause = 'refus', 'Ton live est réservé aux adultes : le chat ne peut pas être lu. Change ce réglage sur TikTok.', 60
        except E.SignatureRateLimitError:
            etat, phrase, pause = 'coupe', 'Trop de connexions, nouvel essai dans 1 min', 60
        except Exception as x:
            rates += 1
            etat, phrase, pause = 'coupe', 'Chat injoignable, je réessaie… (' + type(x).__name__ + ')', min(60, 4 * 2 ** min(rates, 4))
        dire(etat=etat, phrase=phrase)
        try:
            await asyncio.wait_for(c.disconnect(), 5)
            await asyncio.wait_for(c.web.close(), 5)
        except Exception:
            pass
        await asyncio.sleep(pause)


if __name__ == '__main__':
    if len(sys.argv) != 2 or not re.fullmatch(r'[\w.]{2,40}', sys.argv[1]):
        sys.exit('pseudo')
    try:
        asyncio.run(suivre(sys.argv[1]))
    except (KeyboardInterrupt, BrokenPipeError):
        pass
