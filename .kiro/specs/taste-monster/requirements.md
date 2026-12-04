# Taste Monster: requirements

Goal: two friends' music taste becomes one shareable card.

## User stories

1. As a visitor, I want to open `/monster/<a>/<b>` without logging in, so I can see and share a monster card.
2. As a user, I want to pick any two usernames at `/monster`, so I can make a card for me and a friend.
3. As a user, I want a score from 0 to 100, so I can see how close our taste is.
4. As a user, I want a stitched mix that plays 30-second previews, so I can hear the monster.
5. As someone who receives the link, I want a share image with the score, name, usernames and album art, so the link unfurls well on social apps.

## Acceptance criteria (EARS)

- WHEN a visitor opens `/monster/<a>/<b>` for two existing users, THE SYSTEM SHALL show the score, the monster name, and the mix without requiring login.
- WHEN either username does not exist, THE SYSTEM SHALL return a 404 page.
- THE SYSTEM SHALL compute the score as a whole number from 0 to 100.
- WHEN two song lists are identical, THE SYSTEM SHALL score 100.
- WHEN two song lists share no songs, artists or genres, THE SYSTEM SHALL score 0.
- WHEN a dimension (songs, artists or genres) has no data on either side, THE SYSTEM SHALL drop it and rescale the other weights.
- THE SYSTEM SHALL build a mix of about 10 songs: shared songs first, then alternating between the two users.
- WHEN a card loads, THE SYSTEM SHALL fetch fresh preview links, because Deezer links expire.
- THE SYSTEM SHALL expose only song fields for a username through the public function, never emails or user ids.
- WHEN the share image is requested, THE SYSTEM SHALL return a 1200x630 PNG.
