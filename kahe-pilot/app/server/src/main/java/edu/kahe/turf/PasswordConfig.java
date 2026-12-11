package edu.kahe.turf;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/**
 * The one password encoder of the server. Strength 12 by default; operators can
 * change it with PASSWORD_BCRYPT_STRENGTH. Hashing and checking happen only here.
 */
@Configuration
class PasswordConfig {
    @Bean
    BCryptPasswordEncoder passwordEncoder(@Value("${turf.password-strength:12}") int strength) {
        if (strength < 10 || strength > 16) {
            throw new IllegalStateException("PASSWORD_BCRYPT_STRENGTH must be between 10 and 16.");
        }
        return new BCryptPasswordEncoder(strength);
    }
}
