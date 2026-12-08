const appJson = require("./app.json");

/** Solo el export público usa /app. El `expo start --web` local sigue en la raíz. */
module.exports = () => {
  const baseUrl = process.env.EXPO_WEB_BASE_PATH;

  return {
    expo: {
      ...appJson.expo,
      experiments: {
        ...(appJson.expo.experiments || {}),
        ...(baseUrl ? { baseUrl } : {}),
      },
      web: {
        ...appJson.expo.web,
        name: "DOVANE",
        shortName: "DOVANE",
        lang: "es",
        themeColor: "#000000",
        backgroundColor: "#000000",
        display: "standalone",
      },
    },
  };
};
