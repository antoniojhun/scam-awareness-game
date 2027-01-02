# Changelog

Notable changes to Nice Try, Mate. This project follows [semantic versioning](https://semver.org).

## [Unreleased]

### Added

- Two new scams in Spot the scam: a phone call that copies a family member's voice, and a fake compensation payment. In Chinese, the second one is a fake car-recall payment.

### Changed

- The About page now opens with why the game exists: so family and friends stay a step ahead of scammers.

## [0.3.0] — 2027-01-02

### Added

- Seven new visitors in Spot the scam. Four are scams: an investment group chat, a caller who wants to get into your computer, a job you have to pay for, and an invoice with changed bank details. Three are genuine: a technician booking, a plumber's invoice and a job interview.
- Phone calls now look like a call instead of a chat.
- Soft sounds when you answer or find a tip, with a button to turn them off.
- The end of the mission now lists signs many scams share.
- The end of the mission now says what to do if it happens to you, with a button that opens real help.

### Changed

- A round now has eight visitors instead of all of them. Playing again brings different ones.
- The About page is shorter and plainer, reads in Korean and Chinese, and its link now says "About this game", because it is for everyone.
- The characters in disguise are now called scammers, the everyday word, in every language.
- Tips and messages use plainer, more everyday wording in every language.

### Fixed

- The "Practice" label no longer splits in two when a phone uses large text.

## [0.2.0] — 2027-01-02

First public beta, live at <https://nicetrymate.org>.

### Added

- Install it to your home screen and keep playing offline once it has loaded (PWA).
- An About / for educators page, reachable from the first screen and from Help.
- Spot the scam now runs twelve visitors, including QR-code and unpaid-toll rounds drawn from real Australian scams.
- An end-of-mission recap, a play-again path, and an on-device tally of the calls you got right.
- Korean and Simplified Chinese, alongside Australian English.

### Changed

- Tightened the About, README, and partner-pitch wording.

### Security

- A strict Content-Security-Policy on the hosted build. Still no login, and still no data collected.

[0.3.0]: https://github.com/antoniojhun/scam-awareness-game/releases/tag/v0.3.0
[0.2.0]: https://github.com/antoniojhun/scam-awareness-game/releases/tag/v0.2.0
