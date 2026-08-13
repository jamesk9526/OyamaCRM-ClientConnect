"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const desktop = Object.freeze({
    platform: process.platform,
    isDesktop: true
});
electron_1.contextBridge.exposeInMainWorld('desktop', desktop);
