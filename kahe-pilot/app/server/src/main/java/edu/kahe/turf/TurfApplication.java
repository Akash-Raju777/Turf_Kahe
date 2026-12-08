package edu.kahe.turf;

import java.time.Clock;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class TurfApplication {
    public static void main(String[] args) {
        SpringApplication.run(TurfApplication.class, args);
    }

    @Bean
    Clock serverClock() {
        return Clock.systemUTC();
    }
}
