/* eslint-disable no-unused-vars */
import React from 'react';
import { motion } from 'framer-motion';
// eslint-disable-next-line no-unused-vars

const Preloader = ({ setLoading }) => {
    return (
        <motion.div
            className="fixed inset-0 z-[60] bg-[#050505] flex items-center justify-center"
            initial={{ opacity: 1 }}
            animate={{ opacity: 0, pointerEvents: "none" }}
            transition={{ duration: 0.35, delay: 0.35, ease: [0.76, 0, 0.24, 1] }}
            onAnimationComplete={() => setLoading(false)}
        >
            <div className="overflow-hidden relative px-6 text-center flex flex-col items-center">
                <motion.div
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                    className="mb-6"
                >
                    <img src="/logo.png" alt="Adroit Design Logo" className="w-20 h-20 md:w-24 md:h-24 object-contain" />
                </motion.div>
                <motion.h1
                    className="text-white font-logo text-3xl md:text-6xl tracking-[0.2em] md:tracking-[0.4em] uppercase font-bold"
                    initial={{ y: 40, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.4, ease: [0.76, 0, 0.24, 1] }}
                >
                    ADROIT
                </motion.h1>
            </div>
            <motion.div
                className="absolute bottom-10 w-full flex justify-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.05 }}
            >
                <div className="w-64 h-[1px] bg-white/20 overflow-hidden">
                    <motion.div
                        className="h-full bg-[#C5A059]"
                        initial={{ x: "-100%" }}
                        animate={{ x: "0%" }}
                        transition={{ duration: 0.35, ease: "easeInOut" }}
                    />
                </div>
            </motion.div>
        </motion.div>
    );
};

export default Preloader;
