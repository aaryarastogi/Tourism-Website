import React, { useState } from "react";
import { TextField, styled }from '@mui/material'
import PropTypes from 'prop-types'
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import {GoogleLogin , GoogleOAuthProvider} from '@react-oauth/google';
import {motion} from 'framer-motion'
import backend_url from "../../config";
import LoadingFallback from "../../components/LoadingFallback";
import { authenticateWithGoogle } from "../../Auth/Auth";

const EmailStyling=styled(TextField)(({ theme }) => ({
  width: '15rem',
  background: 'transparent',
  [theme.breakpoints.up('sm')]: {
},
}))

const pageVariants = {
    initial: {
      rotateY: -90,
      opacity: 0,
    },
    in: {
      rotateY: 0,
      opacity: 1,
      transition: {
        duration: 1,
      },
    },
    out: {
      rotateY: 90,
      opacity: 0,
      transition: {
        duration: 1,
      },
    },
  };

const Login=()=>{
    const history=useNavigate()
    const[username,setUsername]=useState('');
    const[email,setEmail]=useState('');
    const[password,setPassword]=useState('');
    const[phoneNumber,setPhoneNumber]=useState('');
    const[loading,setLoading]=useState(false);

    const submitSignup = async (e) => {
        e.preventDefault();
        if (loading) return;
        if (!username || !email || !password || !phoneNumber) {
            alert("All fields are required!");
            return;
        }
        if (!email.includes("@")) {
            alert("Invalid email!");
            return;
        }
        if (password.length < 6) {
            alert("Password must be atleast 6 characters!");
            return;
        }
        if (phoneNumber.length !== 10) {
            alert("Phone number must be 10 digits");
            return;
        }
        setLoading(true);
        try {
        const res = await axios.post(`${backend_url}/signup`, {
            username,
            email,
            password,
            phoneNumber,
        });
        if (res.data === "exist") {
            alert("User already exists!");
        } 
        else if (res.data === "success") {
            alert("Registration successful!");
            history("/registered", { state: { id: email } });
        } 
        else {
            alert("Signup failed. Try again.");
        }
        } catch (err) {
        console.log(err);
        alert("Something went wrong");
        } finally {
        setLoading(false);
        }
    };


    let login = false;

    const responseSuccessGoogle = (credentialResponse) =>
        authenticateWithGoogle({
            credentialResponse,
            navigate: history,
            setLoading,
            isLoading: loading,
        });

    const responseFailureGoogle = () => {
        console.log("Google login failed");
    };

    return(
        <>
        {loading && (
            <LoadingFallback
                message="Signing you in..."
                subMessage="Please wait while the website is loading..."
            />
        )}
        <motion.div className="w-full md:h-screen h-auto py-8"
        initial="initial"
        animate="in"
        exit="out"
        variants={pageVariants}
        style={{ perspective: 2000 }}>
            <div className='grid md:grid-cols-2 md:w-7/12 md:h-auto md:ml-auto md:mr-auto md:shadow-xl rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600'>
                <div className="md:my-auto my-16 space-y-6">
                    <h1 className="font-bold capitalize text-white text-3xl">Welcome Back!</h1>
                    <h1 className="text-white text-md ">To keep connected with us please login with your personal info</h1>
                    <div className="bg-transparent border-2 rounded-full w-44 p-2 mx-auto text-xl text-white cursor-pointer"><Link to='/signin'>Sign in</Link></div>
                </div>
                
                <div className="flex flex-col items-center justify-center text-center bg-white rounded-tr-xl rounded-br-xl">
                <div className="my-16 space-y-4">
                    <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">Create Account</h1>
                    <GoogleOAuthProvider clientId="297704508492-ci2ff1dipf6i9sliop0m02k2pqtcdalo.apps.googleusercontent.com">
                    <div className="cursor-pointer mx-[20%]">
                        <GoogleLogin
                            buttonText="Login"
                            onSuccess={responseSuccessGoogle}
                            onError={responseFailureGoogle}
                        />
                    </div>
                    </GoogleOAuthProvider>
                    <h1 className="text-md text-gray-500">or use your email for registration</h1>
                    <EmailStyling label="Name" required={true} variant="outlined" value={username} onChange={(e) => setUsername(e.target.value)}/>
                    <EmailStyling label="Email" required={true} variant="outlined" value={email} onChange={(e) => setEmail(e.target.value)} />
                    <EmailStyling label="Password" variant="outlined" value={password} type="password" onChange={(e) => setPassword(e.target.value)}/>
                    <EmailStyling label="Phone Number" required={true} variant="outlined" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)}/>
                    <div className="uppercase p-2 font-semibold text-white text-xl cursor-pointer bg-gradient-to-r from-indigo-600 to-purple-600 rounded-full px-8 w-36 mx-auto" onClick={submitSignup}>Sign Up</div>
                </div>
                </div>
            </div>
        </motion.div>
        </>
    )
}

export default Login;