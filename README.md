# Shake Warszawa

Day 3 of [Advent of AI Slop](https://advent-of-slop.quesma.com): "Snow globe".

Live: https://gkapusta.github.io/advent-of-slop-03-snow-globe/

![The snow globe, with a Żabka on the spire of the Palace of Culture](public/preview.png)

A voxel Warszawa in a snow globe. Drag the globe to shake it. On a phone you can also shake the phone. The SHAKE
button and the space bar do the same with one knock.

## What is in the globe

The Palace of Culture with a clock that shows the time in Warszawa, the Old Town, the Royal Castle, King Zygmunt on
his column, three towers, the palm tree on its roundabout, the Vistula with a bridge, Stadion Narodowy, the Syrenka,
a Christmas tree, and tram 17 going round.

## What a shake does

- The snow flies. It is carried by the liquid in the globe, which sloshes against the way you move it, and it
  settles on roofs and streets.
- Another Żabka opens. The first ones are in plausible places. Later ones are on the river, the stadium pitch, the
  palm tree and the spire of the Palace of Culture. After that they are built on top of each other.
- Every second shake, tram 17 is later. Sometimes several trams of line 17 arrive together.
- Every third shake, the roadworks move to another street and get a new completion date.
- The pigeons leave the Palace of Culture and come back.

If nobody shakes the globe, smog builds up inside. Shaking ventilates it.

The board at the bottom reports all of it.

## Development

Vite, TypeScript and three.js. The city is built in code, one voxel at a time, in `src/city.ts`.

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build
```

Every push to `main` publishes the page on GitHub Pages. Details for agents: [AGENTS.md](AGENTS.md).
