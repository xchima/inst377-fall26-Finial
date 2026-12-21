let animeChart;

const searchForm = document.getElementById("searchForm");

searchForm.addEventListener("submit", function (event) {
    event.preventDefault();
    searchAnime();
});

// Show notifications using Toastify
function showNotification(message) {

    if (typeof Toastify === "undefined") {
        document.getElementById("favoriteMessage").textContent = message;
        return;
    }

    Toastify({
        text: message,
        duration: 3000,
        gravity: "top",
        position: "right",
        style: {
            background: "#b83e30"
        }
    }).showToast();
}

// FETCH CALL 1
// Retrieve anime from our backend

async function searchAnime() {

    const search = document.getElementById("animeSearch").value.trim();
    const genre = document.getElementById("genre").value;
    const rating = document.getElementById("rating").value;
    const type = document.getElementById("animeType").value;

    const results = document.getElementById("animeResults");
    const message = document.getElementById("loadingMessage");
    const button = document.getElementById("searchButton");

    message.textContent = "Loading anime...";
    results.replaceChildren();
    button.disabled = true;

    if (animeChart) {
        animeChart.destroy();
        animeChart = null;
    }

    try {

        const params = new URLSearchParams({
            search: search,
            genre: genre,
            rating: rating,
            type: type
        });

        const response = await fetch(`/api/anime?${params}`);

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load anime.");
        }

        if (data.length === 0) {
            message.textContent = "No anime found. Try different filters.";
            return;
        }

        message.textContent = `${data.length} anime found.`;

        displayAnime(data);

        if (typeof Chart !== "undefined") {
            createChart(data);
        }

    } catch (error) {

        message.textContent = error.message;

    } finally {

        button.disabled = false;
    }
}

// Display anime cards

function displayAnime(animeList) {

    const results = document.getElementById("animeResults");

    results.replaceChildren();

    animeList.forEach(function (anime) {

        const card = document.createElement("div");
        card.className = "anime-card";

        const image = document.createElement("img");

        image.src = anime.images.jpg.large_image_url;
        image.alt = anime.title;

        const title = document.createElement("h3");

        title.textContent = anime.title_english || anime.title;

        const rating = document.createElement("p");

        rating.className = "rating";
        rating.textContent = `★ Rating: ${anime.score ?? "N/A"}`;

        const episodes = document.createElement("p");

        episodes.textContent =
            `Episodes: ${anime.episodes ?? "Unknown"}`;

        const type = document.createElement("p");

        type.textContent = `Type: ${anime.type ?? "Unknown"}`;

        const button = document.createElement("button");

        button.textContent = "Add to Watchlist";

        button.addEventListener("click", async function () {

            button.disabled = true;

            const saved = await saveFavorite(
                anime.mal_id,
                anime.title_english || anime.title
            );

            if (saved) {
                button.textContent = "Saved ✓";
            } else {
                button.disabled = false;
            }
        });

        card.append(
            image,
            title,
            rating,
            episodes,
            type,
            button
        );

        results.appendChild(card);
    });
}

// FETCH CALL 2
// Save anime to Supabase through our backend

async function saveFavorite(animeId, animeTitle) {

    try {

        const response = await fetch("/api/favorites", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                anime_id: animeId,
                anime_title: animeTitle
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to save anime.");
        }

        showNotification("Anime added to watchlist!");

        await loadFavorites();

        return true;

    } catch (error) {

        showNotification(error.message);

        return false;
    }
}

// FETCH CALL 3
// Retrieve saved anime from Supabase

async function loadFavorites() {

    const favoritesList = document.getElementById("favoritesList");
    const message = document.getElementById("favoriteMessage");

    message.textContent = "Loading watchlist...";

    try {

        const response = await fetch("/api/favorites");

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load watchlist.");
        }

        favoritesList.replaceChildren();

        if (data.length === 0) {
            message.textContent = "Your watchlist is empty.";
            return;
        }

        message.textContent = "";

        data.forEach(function (anime) {

            const item = document.createElement("div");

            item.className = "favorite-item";
            item.textContent = anime.anime_title;

            favoritesList.appendChild(item);
        });

    } catch (error) {

        message.textContent = error.message;
    }
}

// JavaScript Library 1 - Chart.js

function createChart(animeList) {

    const canvas = document.getElementById("animeChart");

    const titles = animeList.map(function (anime) {
        return anime.title_english || anime.title;
    });

    const scores = animeList.map(function (anime) {
        return anime.score;
    });

    animeChart = new Chart(canvas, {

        type: "bar",

        data: {

            labels: titles,

            datasets: [{
                label: "Anime Rating",
                data: scores,
                backgroundColor: "#ff6b57",
                borderColor: "#ff9b8e",
                borderWidth: 1,
                borderRadius: 5
            }]
        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {
                legend: {
                    labels: {
                        color: "white"
                    }
                }
            },

            scales: {

                y: {
                    beginAtZero: true,
                    max: 10,

                    ticks: {
                        color: "white"
                    },

                    grid: {
                        color: "#393950"
                    }
                },

                x: {
                    ticks: {
                        color: "white"
                    }
                }
            }
        }
    });
}

// Automatically load anime and favorites

searchAnime();
loadFavorites();