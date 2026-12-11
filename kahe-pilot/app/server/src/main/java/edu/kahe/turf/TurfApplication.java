package edu.kahe.turf;

import java.time.Clock;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.scheduling.annotation.EnableScheduling;

// Authentication is bearer-token based (SecurityConfig). Excluding the default
// user auto-configuration stops Spring Boot from printing a generated password
// for an in-memory user that no route can ever use.
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@EnableScheduling
public class TurfApplication {
    public static void main(String[] args) {
        SpringApplication.run(TurfApplication.class, args);
    }

    @Bean
    Clock serverClock() {
        return Clock.systemUTC();
    }
}
