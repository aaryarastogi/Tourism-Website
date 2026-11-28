import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useParams } from 'react-router-dom';
import backend_url from '../../config';
import { useTheme } from '../../context/ThemeContext';

function PlaceDetail() {
  const { isDark } = useTheme();
  const { id } = useParams();
  const [place, setPlace] = useState(null);

  useEffect(() => {
    axios.get(`${backend_url}/api/places/${id}`)
      .then(response => setPlace(response.data))
      .catch(error => console.error(error));
  }, [id]);

  if (!place) return <div className={`p-8 text-center font-semibold ${isDark ? 'text-white' : 'text-gray-800'}`}>Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Place Name */}
      <h1 className={`text-4xl font-bold mb-4 ${isDark ? 'text-white' : 'text-gray-800'}`}>{place.name}</h1>

      {/* Place Image */}
      <img
        src={place.image}
        alt={place.name}
        className="w-full h-96 object-cover rounded-lg shadow-md mb-6"
      />

      {/* Place Description */}
      <p className={`text-lg leading-relaxed mb-6 ${isDark ? 'text-gray-100' : 'text-gray-700'}`}>
        {place.description}
      </p>

      {/* Famous Places Section */}
      <div className="p-6 rounded-lg">
        <h2 className={`text-2xl font-semibold mb-4 ${isDark ? 'text-indigo-200' : 'text-gray-800'}`}>
          Famous Places in {place.city}
        </h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {place.famousPlaces.map((famousPlace, index) => (
            <li
              key={index}
              className={`p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 ${
                isDark ? 'bg-gray-800/70 border border-gray-700' : 'bg-transparent'
              }`}
            >
              <span className={isDark ? 'text-gray-100' : 'text-gray-700'}>{famousPlace}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default PlaceDetail;