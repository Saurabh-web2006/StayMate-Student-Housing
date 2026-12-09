import { useState } from "react";
import "./FindPGs.css";

import PGDetails from "./PGDetails";
import Sidebar from "./Sidebar";
import { usePersistentState } from "../utils/usePersistentState";
import { filterAndSortProperties } from "../utils/propertyFilters";


function FindPGs({
  userName = "Sanyam",
  onHome,
  onRoommates,
  onLogout,
  onMessages,
  onSaved,
  onBookings,
  onNotifications,
  onProfile,
  onSettings,
  savedPGs,
  onToggleSaved,
  onBook,
  onContactOwner,
  initialSearch = "",
  onSearchChange,
  listings = [],
  persistenceKey = "staymate:guest"
}) {

  const [search, setSearch] = usePersistentState(`${persistenceKey}:findPGs:search`, initialSearch);
  const [budget, setBudget] = usePersistentState(`${persistenceKey}:findPGs:budget`, "Any Budget");
  const [roomType, setRoomType] = usePersistentState(`${persistenceKey}:findPGs:roomType`, "Any Room");
  const [pgType, setPgType] = usePersistentState(`${persistenceKey}:findPGs:pgType`, "All");
  const [sortBy, setSortBy] = usePersistentState(`${persistenceKey}:findPGs:sort`, "recommended");
  const [selectedPG, setSelectedPG] = usePersistentState(`${persistenceKey}:findPGs:selectedPG`, null);
  const [searchInput, setSearchInput] = useState(initialSearch || search);
  const appliedSearch = initialSearch || search;

  const filteredPGs = filterAndSortProperties(listings, {
    search: appliedSearch,
    budget,
    roomType,
    pgType,
    sortBy,
  });
  const clearFilters = () => {
    setBudget("Any Budget");
    setRoomType("Any Room");
    setPgType("All");
    setSortBy("recommended");
    setSearch("");
    setSearchInput("");
    onSearchChange?.("");
  };
  const submitSearch = (event) => {
    event.preventDefault();
    const nextSearch = searchInput.trim();
    setSearch(nextSearch);
    setSearchInput(nextSearch);
    onSearchChange?.(nextSearch);
  };

  //PG Details

  if (selectedPG) {

    return (
      <PGDetails
        pg={selectedPG}
        onContactOwner={(pg) => onContactOwner?.(pg)}
        onBack={() => setSelectedPG(null)}
        onBook={(pg) => {
          setSelectedPG(null);
          onBook?.(pg);
        }}
      />
    );

  }


  return (

    <div className="find-pg-page">


      {/* Sidebar */}

      <Sidebar

        activePage="find"

        onHome={onHome}

        onFindPGs={() => { }}

        onRoommates={onRoommates}

        onSaved={onSaved}

        onBookings={onBookings}

        onMessages={onMessages}

        onNotifications={onNotifications}

        onProfile={onProfile}

        onSettings={onSettings}

        onLogout={onLogout}

      />

      <main className="find-pg-main">

        <header className="find-pg-topbar">

          <div></div>


          <button className="find-pg-profile" onClick={onProfile} type="button" title="View Profile" aria-label={`Open profile for ${userName}`}>

            <span className="find-pg-avatar">
              {userName.charAt(0)}
            </span>

            <span>
              {userName}
            </span>

            <span className="find-pg-arrow">
              ▾
            </span>

          </button>

        </header>

        <section className="find-pg-heading">

          <p className="find-pg-label">
            FIND YOUR STAY
          </p>

          <h1>
            Find a PG that feels like home.
          </h1>

          <p>
            Explore verified PGs and student accommodations
            near your college.
          </p>

        </section>

        <form className="find-pg-search" onSubmit={submitSearch}>

          <div className="find-pg-search-input">

            <span>
              🔍
            </span>

            <input
              type="text"
              placeholder="Search by PG name or location..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />

          </div>


          <button className="find-pg-search-button" type="submit">
            Search
          </button>

        </form>

        <section className="filters-panel">


          <div className="filter-item">

            <label>
              Budget
            </label>

            <select
              aria-label="Budget"
              value={budget}
              onChange={(e) =>
                setBudget(e.target.value)
              }
            >

              <option>
                Any Budget
              </option>

              <option>
                Under ₹8,000
              </option>

              <option>
                ₹8,000 - ₹10,000
              </option>

              <option>
                Above ₹10,000
              </option>

            </select>

          </div>


          <div className="filter-item">

            <label>
              Room Type
            </label>

            <select
              aria-label="Room Type"
              value={roomType}
              onChange={(e) =>
                setRoomType(e.target.value)
              }
            >

              <option>
                Any Room
              </option>

              <option>
                Single
              </option>

              <option>
                Double
              </option>

              <option>
                Triple
              </option>

            </select>

          </div>


          <div className="filter-item">

            <label>
              PG Type
            </label>

            <select
              aria-label="PG Type"
              value={pgType}
              onChange={(e) =>
                setPgType(e.target.value)
              }
            >

              <option>
                All
              </option>

              <option>
                Boys PG
              </option>

              <option>
                Girls PG
              </option>

              <option>
                Co-living
              </option>

            </select>

          </div>


          <button
            className="clear-filters"

            onClick={clearFilters}
            type="button"
          >
            Clear Filters
          </button>

        </section>

        <section className="pg-results">


          <div className="results-header">

            <div>

              <h2>
                Available PGs
              </h2>

              <p>
                {filteredPGs.length} stays found
              </p>

            </div>


            <select
              className="sort-select"
              aria-label="Sort properties"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
            >

              <option value="recommended">Sort: Recommended</option>

              <option value="highest-rated">Highest Rated</option>

              <option value="price-low-high">Price: Low to High</option>

              <option value="price-high-low">Price: High to Low</option>

            </select>

          </div>

          {filteredPGs.length > 0 ? (

            <div className="find-pg-grid">

              {filteredPGs.map((pg) => (

                <div
                  className="find-pg-card"
                  key={pg.id}
                >

                  <div className="pg-image">

                    <img
                      src={pg.image}
                      alt={pg.name}
                    />


                    <button
                      className={`pg-heart ${savedPGs.some((saved) => saved.id === pg.id)
                          ? "saved"
                          : ""
                        }`}
                      onClick={() => onToggleSaved(pg)}
                    >
                      {savedPGs.some((saved) => saved.id === pg.id)
                        ? "♥"
                        : "♡"}
                    </button>

                  </div>

                  <div className="find-pg-card-content">


                    <div className="find-pg-card-title">

                      <h3>
                        {pg.name}
                      </h3>

                      <p>
                        📍 {pg.location}
                      </p>

                    </div>


                    <div className="find-pg-distance">
                      {pg.distance}
                    </div>


                    <div className="find-pg-details">

                      <span className="find-pg-rating">
                        ⭐ {pg.rating}

                        <small>
                          ({pg.reviews})
                        </small>

                      </span>


                      <span>
                        {pg.room} Room
                      </span>


                      <span>
                        {pg.type}
                      </span>

                    </div>


                    <div className="amenities">

                      {(Array.isArray(pg.amenities) ? pg.amenities : []).map(
                        (amenity, index) => (

                          <span key={index}>
                            {amenity}
                          </span>

                        )
                      )}

                    </div>


                    <div className="find-pg-card-bottom">

                      <div>

                        <strong>
                          ₹{pg.price.toLocaleString()}
                        </strong>

                        <small>
                          /month
                        </small>

                      </div>


                      <button
                        onClick={() =>
                          setSelectedPG(pg)
                        }
                      >
                        View Details →
                      </button>

                    </div>

                  </div>

                </div>

              ))}

            </div>

          ) : (

            <div className="no-results">

              <div>
                🔍
              </div>

              <h3>
                No PGs found
              </h3>

              <p>
                Try changing your search or filters.
              </p>

              <button
                type="button"
                onClick={() => {
                  clearFilters();
                }}
              >
                Clear Filters
              </button>

            </div>

          )}

        </section>

      </main>

    </div>
  );
}


export default FindPGs;
