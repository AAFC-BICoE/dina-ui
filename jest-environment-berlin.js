const { default: JsdomEnvironment } = require("jest-environment-jsdom");

/** Runs a test file in a UTC+ timezone, since jest-global-setup.js forces UTC. */
module.exports = class BerlinEnvironment extends JsdomEnvironment {
  constructor(...args) {
    super(...args);
    this.originalTimezone = process.env.TZ;
    process.env.TZ = "Europe/Berlin";
  }

  async teardown() {
    process.env.TZ = this.originalTimezone;
    await super.teardown();
  }
};
