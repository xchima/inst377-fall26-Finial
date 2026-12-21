# inst377-fall26-Finial

# Anime Finder

## Project Description

Anime Finder is a web application that helps users discover
anime based on their preferred genres, ratings, and anime types.

Users can search for anime, compare community ratings using
interactive charts, and save anime to a shared watchlist.

The application retrieves anime information from the Jikan API
and stores saved anime using Supabase.

## Target Browsers

- Google Chrome
- Microsoft Edge
- Mozilla Firefox
- Safari
- Android Chrome
- iOS Safari

## Technologies Used

- HTML
- CSS
- JavaScript
- Node.js
- Express
- Supabase
- Jikan API
- Chart.js
- Toastify.js

## Developer Manual

[View Developer Manual](docs/DeveloperManual.md)

## Installation

Install Node.js 22 and download the repository.

Open the project directory in a terminal and run `npm install`.

Create a .env file containing SUPABASE_URL and SUPABASE_KEY.

## Running the Application

Run `npm start`.

Open http://localhost:3000 in your browser.

## Testing

Run `npm test` to check JavaScript syntax.

Manually test anime searches, filters, chart rendering,
database insertion and watchlist retrieval.

## API Endpoints

### GET /api/anime

Retrieves anime information from Jikan using optional
search, genre, rating and type parameters.

### GET /api/favorites

Retrieves saved anime from Supabase.

### POST /api/favorites

Saves an anime ID and title to Supabase.

## Known Limitations

- Jikan may temporarily restrict frequent requests.
- The application requires an internet connection.
- Favorites are shared between users.
- Individual user authentication is unavailable.

## Future Development

- Add individual user accounts.
- Implement personalized recommendations.
- Allow users to remove saved anime.
- Add anime trailers and episode information.
- Add pagination and additional search filters.


ALso may make changes if api struggles

My website

https://animefinder-chima.vercel.app/about.html
