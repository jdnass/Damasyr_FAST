"use strict";
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", {scope:"./",updateViaCache:"none"}).catch(error =>
      console.info("Damasyr FAST offline registration unavailable", error.message));
  });
}

