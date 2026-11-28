import React from "react";

//assets
import sad from '../../Images/nobookings.png'
import { useTheme } from "../../context/ThemeContext";

const NoBookings=()=>{
    const { isDark } = useTheme();
    return(
        <div className="flex flex-col items-center justify-center w-full h-auto py-16">
            <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-full p-8 mb-6">
                <img src={sad} className="md:w-64 w-48"/>
            </div>
            <h1 className={`text-2xl md:text-3xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-700'}`}>No Bookings Available</h1>
            <p className={`text-center max-w-md ${isDark ? 'text-gray-200' : 'text-gray-500'}`}>You haven't made any bookings yet. Start planning your next trip!</p>
        </div>
    )
}

export default NoBookings;