# New look for Chicago Incentive Explorer: release 1

December 23, 2026. Status: approved December 23, 2026. Scope widened the same day: the owner named the four-page mockup as the build reference, so Programs, Map and Report are in this release.

## Why

Make the site feel elevated without changing what it is, and retire the CSIM name. A visitor should understand it in seconds and type an address.

## What changes

**Everywhere**
- The CSIM box in the header and footer becomes the lit-block mark beside "Chicago Incentive Explorer".
- New lit-block icon for browser tabs, plus an iPhone home-screen version, which the site lacks today.
- The footer gets the blue-ink 1909 lakefront. On the homepage it is the 1909-to-today slider; on other pages it is a still image, so the slider stays special and pages stay light.

**Homepage**
- Styling from the homepage mockup, section by section, in the same order as today.
- **The new "What could your address unlock?" video is required.** It replaces both old video files. The page currently offers a second format (`howto.webm`) first, so replacing only the mp4 would leave the old video playing for most visitors.
- The dome sits in the middle, with the coverage numbers.
- The main headline stays "Find Chicago Incentives by Address". The new headline appears in the video.

**Start page**
- Light blueprint style, street-map background, dome at the bottom.
- Headline: "What could your address unlock?"
- Small label: "Free funding lookup for Chicago businesses".
- Everything else keeps its current wording.

**Programs, Map and Report**
- Match the look of the four-page mockup. Every current control, filter, layer, section, number and link stays, and live data replaces the mockup's sample values.
- The map page title "Chicago Site Incentive Map" stays as worded in the mockup.

**CSIM clean-up**
- Remove the old one-pager and pitch deck from the public site. Both still use the CSIM name, and nothing in the site's code links to them. Copies stay in the project history. Old links to them would redirect to the homepage.
- Keep one hidden CSIM label in the code. It holds unsaved reports in visitors' browsers, and renaming it could lose them.

## What stays the same

- Address search, reports, map, menus, sign-in, tracking and the welcome tour's behavior.
- Homepage counts keep coming from live data, not from numbers typed into the mockup.
- Links from the homepage to programs, neighborhoods and answers, which bring in search traffic.

## Not in this release

- The products page, the professional tools section, and the traffic fixes (address box on program pages, tour, map failures).

## Approaches considered

| Way | Trade-off |
|---|---|
| Homepage, Start and shared pieces first | Live soonest, but leaves two styles on the site for a while. |
| **All five pages at once (chosen by the owner)** | Consistent on day one. Map and Report are the most complex pages, so their look changes and their behavior does not. |
| Logo, icon and video only | Fastest, but not the new look. |

## Constraints

- Work on a separate branch from the current live code. The main project folder has unsaved zoning work that stays untouched.
- The slider must work by touch, mouse and keyboard.
- The video stays silent, shows a still image first, and does not autoplay for people who ask for less motion.
- The Start page stops loading the 3.8 MB map image.
- Map credit to OpenStreetMap stays visible wherever its map appears.

## Done means

1. Existing automated tests and the production build pass, with tests added for the slider, the new mark and the video.
2. Every current section, link and button on the five pages is accounted for against the live site.
3. Checked at phone, tablet and desktop sizes, with the slider tried by touch in the iPhone simulator.
4. No visible "CSIM" on any page in this release.
5. You review a preview link before anything goes live.
6. After your go-ahead: automated checks pass, the deploy succeeds, and the live site is tested.

## My calls, easy to change

- Slider on the homepage only.
- Navy version of the lit-block icon with the window-light accent.
- The old homepage headline stays, because it says plainly what the site does and matches how people search.
