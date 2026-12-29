import type { WeatherId } from "@pokedata/game";
import * as Phaser from "phaser";

/*
 * La météo se joue sur une scène à part, par-dessus la carte : pluie et neige gardent leur
 * taille quel que soit le zoom, et ne gênent jamais les clics.
 */

const RAIN = "weather-rain";
const SNOW = "weather-snow";

const TINTS: Partial<Record<WeatherId, { color: number; alpha: number }>> = {
  sunny: { color: 0xfff0b8, alpha: 0.07 },
  cloudy: { color: 0x5f7690, alpha: 0.08 },
  rain: { color: 0x3d5876, alpha: 0.2 },
  storm: { color: 0x26344f, alpha: 0.34 },
  drought: { color: 0xffa53a, alpha: 0.16 },
  snow: { color: 0xdcebff, alpha: 0.14 },
};

export class WeatherScene extends Phaser.Scene {
  private weather: WeatherId = "cloudy";
  private tint?: Phaser.GameObjects.Rectangle;
  private flash?: Phaser.GameObjects.Rectangle;
  private layers: { sprite: Phaser.GameObjects.TileSprite; dx: number; dy: number }[] = [];
  private nextFlash = 0;
  private still = false;

  private density: number;

  constructor(density: number) {
    super("weather");
    this.density = density;
  }

  create() {
    this.still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.input.enabled = false;
    this.paint();
    const { width, height } = this.scale;
    this.tint = this.add.rectangle(0, 0, width, height, 0, 0).setOrigin(0);
    this.flash = this.add.rectangle(0, 0, width, height, 0xffffff, 0).setOrigin(0).setDepth(10);
    this.scale.on("resize", (size: Phaser.Structs.Size) => {
      this.tint?.setSize(size.width, size.height);
      this.flash?.setSize(size.width, size.height);
      for (const { sprite } of this.layers) sprite.setSize(size.width, size.height);
    });
    this.apply();
  }

  private paint() {
    const random = (min: number, max: number) => min + Math.random() * (max - min);
    const rain = this.textures.createCanvas(RAIN, 256, 256)!;
    const drops = rain.getContext();
    drops.strokeStyle = "rgba(214, 234, 255, 0.75)";
    drops.lineWidth = 1.6;
    drops.lineCap = "round";
    for (let index = 0; index < 26; index++) {
      const x = random(10, 246);
      const y = random(0, 230);
      drops.beginPath();
      drops.moveTo(x, y);
      drops.lineTo(x - 5, y + random(14, 24));
      drops.stroke();
    }
    rain.refresh();
    const snow = this.textures.createCanvas(SNOW, 256, 256)!;
    const flakes = snow.getContext();
    flakes.fillStyle = "rgba(255, 255, 255, 0.92)";
    for (let index = 0; index < 24; index++) {
      flakes.beginPath();
      flakes.arc(random(6, 250), random(6, 250), random(1.4, 3.6), 0, Math.PI * 2);
      flakes.fill();
    }
    snow.refresh();
  }

  setWeather(weather: WeatherId) {
    if (weather === this.weather) return;
    this.weather = weather;
    if (this.tint) this.apply();
  }

  private apply() {
    const { width, height } = this.scale;
    const tint = TINTS[this.weather];
    this.tint?.setFillStyle(tint?.color ?? 0, tint?.alpha ?? 0);
    for (const { sprite } of this.layers) sprite.destroy();
    this.layers = [];
    const fall = (key: string, scale: number, alpha: number, dx: number, dy: number) => {
      const sprite = this.add
        .tileSprite(0, 0, width, height, key)
        .setOrigin(0)
        .setAlpha(alpha)
        .setTileScale(scale * this.density);
      this.layers.push({ sprite, dx, dy });
    };
    if (this.weather === "rain" || this.weather === "storm") {
      const heavy = this.weather === "storm" ? 1.35 : 1;
      fall(RAIN, 1.1, 0.5, 0.14 * heavy, -0.62 * heavy);
      fall(RAIN, 1.7, 0.6, 0.2 * heavy, -0.9 * heavy);
    } else if (this.weather === "snow") {
      fall(SNOW, 1, 0.75, 0.012, -0.045);
      fall(SNOW, 1.8, 0.9, -0.02, -0.075);
    }
  }

  override update(time: number, delta: number) {
    if (this.still) return;
    for (const { sprite, dx, dy } of this.layers) {
      sprite.tilePositionX += dx * delta;
      sprite.tilePositionY += dy * delta;
    }
    if (this.weather !== "storm" || !this.flash || time < this.nextFlash) return;
    // Un éclair discret, jamais plus d'un toutes les sept secondes.
    if (this.nextFlash > 0) {
      this.tweens.add({ targets: this.flash, fillAlpha: { from: 0.28, to: 0 }, duration: 520 });
    }
    this.nextFlash = time + Phaser.Math.Between(7000, 16000);
  }
}
