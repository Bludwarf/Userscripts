# Spotify

Exemple de requête pour la playlist [Apaisé](https://open.spotify.com/playlist/2jlydjl9vOWx6xTeMP9LxS) :

```http request
POST /pathfinder/v2/query HTTP/3

{
  "variables": {
    "uri": "spotify:playlist:2jlydjl9vOWx6xTeMP9LxS",
    "offset": 0,
    "limit": 25,
    "enableWatchFeedEntrypoint": true,
    "includeEpisodeContentRatingsV2": true
  },
  "operationName": "fetchPlaylist",
  "extensions": {
    "persistedQuery": {
      "version": 1,
      "sha256Hash": "5c94045b048151be305a86df3e5c339309cbe07082e2f7975dbf14b055b06e6b"
    }
  }
}
```

Réponse : [PlaylistItemsPage-0.json](../src/test-resources/responses/spotify/PlaylistItemsPage-0.json)
