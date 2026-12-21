const express = require("express");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Supabase connection

let supabase = null;

if (process.env.SUPABASE_URL && process.env.SUPABASE_KEY) {

    supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_KEY
    );

    console.log("Supabase client initialized.");
}

// Genre conversion for AniList

const genreMap = {
    "1": "Action",
    "2": "Adventure",
    "4": "Comedy",
    "8": "Drama",
    "10": "Fantasy",
    "22": "Romance",
    "24": "Sci-Fi",
    "30": "Sports"
};

// PRIMARY API - Jikan

async function getJikanAnime(search, genre, rating, type) {

    const params = new URLSearchParams();

    params.set("limit", "12");
    params.set("sfw", "true");
    params.set("order_by", "score");
    params.set("sort", "desc");

    if (search) params.set("q", search);
    if (genre) params.set("genres", genre);
    if (rating) params.set("min_score", rating);
    if (type) params.set("type", type);

    const response = await fetch(
        `https://api.jikan.moe/v4/anime?${params}`,
        {
            signal: AbortSignal.timeout(5000)
        }
    );

    if (!response.ok) {
        throw new Error(`Jikan HTTP ${response.status}`);
    }

    const data = await response.json();

    if (!Array.isArray(data.data)) {
        throw new Error("Invalid Jikan response.");
    }

    console.log("Anime successfully retrieved from Jikan.");

    return data.data;
}

// BACKUP API - AniList

async function getAniListAnime(search, genre, rating, type) {

    const query = `
        query (
            $search: String,
            $genre: String,
            $format: MediaFormat,
            $minimumScore: Int
        ) {
            Page(page: 1, perPage: 12) {
                media(
                    type: ANIME,
                    search: $search,
                    genre: $genre,
                    format: $format,
                    averageScore_greater: $minimumScore,
                    isAdult: false,
                    sort: [SCORE_DESC]
                ) {
                    id
                    idMal

                    title {
                        romaji
                        english
                    }

                    coverImage {
                        large
                    }

                    averageScore
                    episodes
                    format
                }
            }
        }
    `;

    const variables = {};

    if (search) {
        variables.search = search;
    }

    if (genre && genreMap[genre]) {
        variables.genre = genreMap[genre];
    }

    if (type) {
        variables.format = type.toUpperCase();
    }

    if (rating) {
        variables.minimumScore = Number(rating) * 10 - 1;
    }

    const response = await fetch(
        "https://graphql.anilist.co",
        {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },

            body: JSON.stringify({
                query: query,
                variables: variables
            }),

            signal: AbortSignal.timeout(10000)
        }
    );

    if (!response.ok) {
        throw new Error(`AniList HTTP ${response.status}`);
    }

    const data = await response.json();

    if (data.errors) {
        throw new Error(data.errors[0].message);
    }

    console.log("Anime successfully retrieved from AniList.");

    // Convert AniList data into the format
    // expected by our existing frontend

    return data.data.Page.media
        .filter(anime => anime.idMal !== null)
        .map(anime => ({

            mal_id: anime.idMal,

            title: anime.title.romaji,

            title_english:
                anime.title.english || anime.title.romaji,

            images: {
                jpg: {
                    large_image_url: anime.coverImage.large
                }
            },

            score: anime.averageScore !== null
                ? anime.averageScore / 10
                : null,

            episodes: anime.episodes,

            type: anime.format
        }));
}

// ENDPOINT 1
// Retrieve anime with automatic API backup

app.get("/api/anime", async (req, res) => {

    const { search, genre, rating, type } = req.query;

    if (
        (search !== undefined &&
            (typeof search !== "string" || search.length > 80)) ||

        (genre && !Object.keys(genreMap).includes(genre)) ||

        (rating && !["6", "7", "8", "9"].includes(rating)) ||

        (type && !["tv", "movie", "ova", "special"].includes(type))
    ) {

        return res.status(400).json({
            error: "Invalid search filters."
        });
    }

    try {

        console.log("Attempting to use Jikan API...");

        const anime = await getJikanAnime(
            search,
            genre,
            rating,
            type
        );

        res.set("X-Anime-Source", "Jikan");

        return res.json(anime);

    } catch (error) {

        console.error("Jikan failed:", error.message);

        console.log("Switching to AniList API...");

        try {

            const anime = await getAniListAnime(
                search,
                genre,
                rating,
                type
            );

            res.set("X-Anime-Source", "AniList");

            return res.json(anime);

        } catch (backupError) {

            console.error(
                "AniList failed:",
                backupError.message,
                backupError.cause
            );

            return res.status(502).json({
                error: "Both anime services are unavailable. Please try again."
            });
        }
    }
});

// ENDPOINT 2
// Retrieve saved anime from Supabase

app.get("/api/favorites", async (req, res) => {

    if (!supabase) {

        return res.status(503).json({
            error: "Supabase is not configured."
        });
    }

    try {

        const { data, error } = await supabase
            .from("favorites")
            .select("id, anime_id, anime_title")
            .order("id", { ascending: false });

        if (error) {
            throw error;
        }

        return res.json(data);

    } catch (error) {

        console.error("Supabase error:", error.message);

        return res.status(500).json({
            error: "Unable to retrieve favorites."
        });
    }
});

// ENDPOINT 3
// Save anime to Supabase

app.post("/api/favorites", async (req, res) => {

    if (!supabase) {

        return res.status(503).json({
            error: "Supabase is not configured."
        });
    }

    try {

        const { anime_id, anime_title } = req.body || {};

        if (
            !Number.isSafeInteger(anime_id) ||
            anime_id <= 0 ||
            typeof anime_title !== "string" ||
            anime_title.trim().length === 0 ||
            anime_title.length > 300
        ) {

            return res.status(400).json({
                error: "Invalid anime information."
            });
        }

        const { data, error } = await supabase
            .from("favorites")
            .insert([
                {
                    anime_id: anime_id,
                    anime_title: anime_title.trim()
                }
            ])
            .select();

        if (error) {

            if (error.code === "23505") {

                return res.status(409).json({
                    error: "Anime already exists in your watchlist."
                });
            }

            throw error;
        }

        console.log("Anime saved successfully.");

        return res.status(201).json(data);

    } catch (error) {

        console.error("Supabase error:", error.message);

        return res.status(500).json({
            error: "Unable to save anime."
        });
    }
});

// Start server locally

if (require.main === module) {

    app.listen(PORT, () => {

        console.log(
            `Server running at http://localhost:${PORT}`
        );
    });
}

// Export for Vercel

module.exports = app;